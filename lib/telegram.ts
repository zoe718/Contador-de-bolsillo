// Bot de Telegram: mismas reglas y mismo veredicto que la web, en texto.

import { createHash } from "node:crypto";

import { ivaDestacado, pesos } from "./formato.ts";
import { ETIQUETA_FORMA_PAGO } from "./reglas.ts";
import type { Extraccion, Razon, Veredicto } from "./reglas.ts";

export interface MensajeTelegram {
  text?: string;
  photo?: { file_id: string; file_size?: number }[];
  document?: { file_id: string; mime_type?: string; file_size?: number };
}

const MARCA: Record<Razon["nivel"], string> = { bloqueo: "✗", alerta: "!", ok: "✓", info: "·" };
const IMAGENES = ["image/jpeg", "image/png", "image/webp"];

export function mensajeVeredicto(e: Extraccion, v: Veredicto): string {
  const lineas = [v.titulo.toUpperCase(), v.resumen];
  const esComprobante = v.estado !== "no_es_ticket";

  if (esComprobante) {
    lineas.push(
      "",
      [
        e.emisor ?? "Comercio: no se lee",
        e.total === null ? "Total: no se lee" : pesos.format(e.total),
        e.forma_pago === "no_visible" ? "Pago: no se ve" : ETIQUETA_FORMA_PAGO[e.forma_pago],
      ].join(" · "),
    );
    const iva = ivaDestacado(e, v);
    if (iva) lineas.push(`${iva.texto}: ${pesos.format(iva.monto)}`);
  }
  if (v.razones.length > 0) {
    lineas.push("", "Por qué:");
    for (const r of v.razones) {
      lineas.push(`${MARCA[r.nivel]} ${r.titulo}. ${r.detalle}${r.fundamento ? ` (${r.fundamento})` : ""}`);
    }
  }
  if (v.pasos.length > 0) {
    lineas.push("", "Qué hacer ahora:");
    v.pasos.forEach((paso, i) => lineas.push(`${i + 1}. ${paso}`));
  }
  if (esComprobante) {
    lineas.push("", "Orientación general con reglas de la Ley del ISR y del IVA. No sustituye a tu contador.");
  }
  return lineas.join("\n");
}

// Telegram manda cada foto en varios tamaños, de menor a mayor: se toma el más grande que quepa.
export function elegirImagen(m: MensajeTelegram, pesoMaximo: number): { fileId: string; mediaType: string } | null {
  if (m.photo?.length) {
    const mejor = [...m.photo].reverse().find((foto) => (foto.file_size ?? 0) <= pesoMaximo);
    return mejor ? { fileId: mejor.file_id, mediaType: "image/jpeg" } : null;
  }
  const d = m.document;
  if (d?.mime_type && IMAGENES.includes(d.mime_type) && (d.file_size ?? 0) <= pesoMaximo) {
    return { fileId: d.file_id, mediaType: d.mime_type };
  }
  return null;
}

// Cada chat se guarda como un "dispositivo": un UUID estable derivado del id del chat.
export function dispositivoDeChat(chatId: number): string {
  const h = createHash("sha256").update(`telegram:${chatId}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
