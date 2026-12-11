import { randomUUID } from "node:crypto";

import { leerComprobante } from "@/lib/extraccion";
import { normalizar } from "@/lib/normalizar";
import { evaluar, type Extraccion } from "@/lib/reglas";
import { supabaseServidor } from "@/lib/supabase-servidor";
import { ES_UUID } from "@/lib/uuid";

export const maxDuration = 60;

const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const PESO_MAXIMO = 4 * 1024 * 1024;
const LIMITE_POR_DISPOSITIVO = 30;
const LIMITE_GLOBAL = 600;

const fallo = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const datos = await request.formData().catch(() => null);
  const imagen = datos?.get("imagen");
  const dispositivo = datos?.get("dispositivo");
  if (!(imagen instanceof File) || !(imagen.type in EXTENSION)) {
    return fallo("Sube una foto en JPG, PNG o WebP.", 400);
  }
  if (imagen.size === 0 || imagen.size > PESO_MAXIMO) return fallo("La foto pesa demasiado (máximo 4 MB).", 413);
  if (typeof dispositivo !== "string" || !ES_UUID.test(dispositivo)) return fallo("Solicitud incompleta.", 400);

  const supabase = supabaseServidor();

  // Freno de abuso: el lector cuesta dinero por llamada.
  const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString();
  const [propios, todos] = await Promise.all([
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("device_id", dispositivo)
      .gte("created_at", haceUnaHora),
    supabase.from("tickets").select("id", { count: "exact", head: true }).gte("created_at", haceUnaHora),
  ]);
  if (propios.error || todos.error) {
    console.error("limites", propios.error ?? todos.error);
    return fallo("No pude conectar con la base de datos. Intenta de nuevo.", 503);
  }
  if ((propios.count ?? 0) >= LIMITE_POR_DISPOSITIVO || (todos.count ?? 0) >= LIMITE_GLOBAL) {
    return fallo("Hay muchos tickets en este momento. Intenta en unos minutos.", 429);
  }

  const bytes = Buffer.from(await imagen.arrayBuffer());
  const id = randomUUID();
  const ruta = `${dispositivo}/${id}.${EXTENSION[imagen.type]}`;
  const subida = supabase.storage.from("tickets").upload(ruta, bytes, { contentType: imagen.type });
  const borrarFoto = async () => {
    if (!(await subida).error) await supabase.storage.from("tickets").remove([ruta]);
  };

  let extraccion: Extraccion;
  try {
    extraccion = normalizar(await leerComprobante(bytes.toString("base64"), imagen.type));
  } catch (e) {
    console.error("lector", e);
    await borrarFoto();
    return fallo("No pude leer el ticket. Intenta de nuevo.", 502);
  }

  const veredicto = evaluar(extraccion);
  if (veredicto.estado === "no_es_ticket") {
    await borrarFoto();
    return Response.json({ extraccion, veredicto, guardado: false });
  }

  const foto = await subida;
  if (foto.error) console.error("storage", foto.error);
  const [ticket, actividad] = await Promise.all([
    supabase.from("tickets").insert({
      id,
      device_id: dispositivo,
      image_path: foto.error ? null : ruta,
      tipo: extraccion.tipo,
      emisor: extraccion.emisor,
      rfc_emisor: extraccion.rfc_emisor,
      fecha: extraccion.fecha,
      subtotal: extraccion.subtotal,
      iva: extraccion.iva,
      total: extraccion.total,
      forma_pago: extraccion.forma_pago,
      categoria: extraccion.categoria,
      descripcion: extraccion.descripcion,
      estado: veredicto.estado,
      porcentaje_deducible: veredicto.porcentaje,
      iva_acreditable: veredicto.iva_acreditable,
      veredicto,
      extraccion,
    }),
    supabase
      .from("actividad")
      .insert({ categoria: extraccion.categoria, estado: veredicto.estado, total: extraccion.total }),
  ]);
  if (ticket.error || actividad.error) console.error("database", ticket.error ?? actividad.error);

  return Response.json({ id, extraccion, veredicto, guardado: !ticket.error });
}
