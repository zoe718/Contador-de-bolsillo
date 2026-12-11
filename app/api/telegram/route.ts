import { timingSafeEqual } from "node:crypto";

import { analizarComprobante, PESO_MAXIMO } from "@/lib/analizar";
import { dispositivoDeChat, elegirImagen, mensajeVeredicto, type MensajeTelegram } from "@/lib/telegram";

export const maxDuration = 60;

const API = "https://api.telegram.org";
const AYUDA =
  "Mándame la foto de un ticket o una factura y te digo si es deducible ante el SAT, por qué, y qué hacer hoy para no perder el gasto.";

function iguales(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function llamar(token: string, metodo: string, cuerpo: unknown) {
  const res = await fetch(`${API}/bot${token}/${metodo}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(10_000),
  });
  return (await res.json()) as { ok: boolean; result?: { file_path?: string } };
}

// Webhook del bot. Telegram firma cada llamada con el secreto que se registró en setWebhook.
export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secreto = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secreto) return new Response(null, { status: 503 });
  if (!iguales(request.headers.get("x-telegram-bot-api-secret-token") ?? "", secreto)) {
    return new Response(null, { status: 401 });
  }

  const update = (await request.json().catch(() => null)) as {
    message?: MensajeTelegram & { chat?: { id?: number } };
  } | null;
  const mensaje = update?.message;
  const chat = mensaje?.chat?.id;
  // Siempre 200: si Telegram recibe un error reintenta el mismo mensaje y se volvería a cobrar la lectura.
  const recibido = new Response(null, { status: 200 });
  if (!mensaje || typeof chat !== "number") return recibido;

  const responder = (text: string) =>
    llamar(token, "sendMessage", { chat_id: chat, text }).catch(() => console.error("telegram: no pude responder"));

  try {
    const imagen = elegirImagen(mensaje, PESO_MAXIMO);
    if (!imagen) {
      await responder(AYUDA);
      return recibido;
    }
    void llamar(token, "sendChatAction", { chat_id: chat, action: "typing" }).catch(() => {});

    const archivo = await llamar(token, "getFile", { file_id: imagen.fileId });
    const ruta = archivo.result?.file_path;
    if (!archivo.ok || !ruta) throw new Error("getFile sin ruta");
    const descarga = await fetch(`${API}/file/bot${token}/${ruta}`, { signal: AbortSignal.timeout(20_000) });
    if (!descarga.ok) throw new Error(`descarga ${descarga.status}`);
    const bytes = Buffer.from(await descarga.arrayBuffer());
    if (bytes.length === 0 || bytes.length > PESO_MAXIMO) {
      await responder("Esa imagen pesa demasiado. Mándala como foto, no como archivo.");
      return recibido;
    }

    const r = await analizarComprobante(bytes, imagen.mediaType, dispositivoDeChat(chat));
    await responder(r.ok ? mensajeVeredicto(r.extraccion, r.veredicto) : r.error);
  } catch (e) {
    console.error("telegram", e instanceof Error ? e.message : "error");
    await responder("No pude leer ese ticket. Intenta de nuevo con otra foto.");
  }
  return recibido;
}
