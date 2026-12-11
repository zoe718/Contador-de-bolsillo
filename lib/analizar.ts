import { randomUUID } from "node:crypto";

import { leerComprobante } from "./extraccion.ts";
import { normalizar } from "./normalizar.ts";
import { evaluar, type Extraccion, type Veredicto } from "./reglas.ts";
import { supabaseServidor } from "./supabase-servidor.ts";

export const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const PESO_MAXIMO = 4 * 1024 * 1024;
const LIMITE_POR_DISPOSITIVO = 30;
const LIMITE_GLOBAL = 600;

export type Analisis =
  | { ok: true; id: string | null; extraccion: Extraccion; veredicto: Veredicto; guardado: boolean }
  | { ok: false; status: number; error: string };

const fallo = (error: string, status: number): Analisis => ({ ok: false, status, error });

// Foto a Storage, lectura con IA, veredicto por reglas y registro en Database. Lo usan la web y Telegram.
export async function analizarComprobante(bytes: Buffer, mediaType: string, dispositivo: string): Promise<Analisis> {
  let supabase: ReturnType<typeof supabaseServidor>;
  try {
    supabase = supabaseServidor();
  } catch (e) {
    console.error("config", e);
    return fallo("El servicio no está disponible en este momento.", 503);
  }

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

  const id = randomUUID();
  const ruta = `${dispositivo}/${id}.${EXTENSION[mediaType]}`;
  const subida = supabase.storage.from("tickets").upload(ruta, bytes, { contentType: mediaType });
  const borrarFoto = async () => {
    if (!(await subida).error) await supabase.storage.from("tickets").remove([ruta]);
  };

  let extraccion: Extraccion;
  try {
    extraccion = normalizar(await leerComprobante(bytes.toString("base64"), mediaType));
  } catch (e) {
    console.error("lector", e);
    await borrarFoto();
    return fallo("No pude leer el ticket. Intenta de nuevo.", 502);
  }

  const veredicto = evaluar(extraccion);
  if (veredicto.estado === "no_es_ticket") {
    await borrarFoto();
    return { ok: true, id: null, extraccion, veredicto, guardado: false };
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

  return { ok: true, id, extraccion, veredicto, guardado: !ticket.error };
}
