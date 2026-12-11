import { analizarComprobante, EXTENSION, PESO_MAXIMO } from "@/lib/analizar";
import { ES_UUID } from "@/lib/uuid";

export const maxDuration = 60;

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

  const r = await analizarComprobante(Buffer.from(await imagen.arrayBuffer()), imagen.type, dispositivo);
  if (!r.ok) return fallo(r.error, r.status);
  return Response.json({ id: r.id, extraccion: r.extraccion, veredicto: r.veredicto, guardado: r.guardado });
}
