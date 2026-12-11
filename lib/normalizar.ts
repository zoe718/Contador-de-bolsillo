// Valida y limpia lo que devuelve la IA antes de que toque las reglas o la base.
// Lo que no se puede validar queda en null y se marca como dudoso: nunca se inventa.

import { CAMPOS, CATEGORIAS, FORMAS_PAGO, TIPOS } from "./reglas.ts";
import type { Campo, Extraccion } from "./reglas.ts";

const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
const MONTO_MAXIMO = 10_000_000;

function texto(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const limpio = v.replace(/\s+/g, " ").trim();
  return limpio ? limpio.slice(0, max) : null;
}

function monto(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MONTO_MAXIMO) return null;
  return Math.round(v * 100) / 100;
}

function fecha(v: unknown, hoy: Date): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  if (d.getUTCFullYear() < 2000 || d.getTime() > hoy.getTime() + 36 * 3600 * 1000) return null;
  return v;
}

function opcion<T extends string>(v: unknown, opciones: readonly T[], porDefecto: T): T {
  return typeof v === "string" && (opciones as readonly string[]).includes(v) ? (v as T) : porDefecto;
}

export function normalizar(crudo: unknown, hoy: Date = new Date()): Extraccion {
  const c = (crudo && typeof crudo === "object" ? crudo : {}) as Record<string, unknown>;
  const dudosos = new Set<Campo>(
    Array.isArray(c.campos_dudosos)
      ? c.campos_dudosos.filter((x): x is Campo => (CAMPOS as readonly unknown[]).includes(x))
      : [],
  );

  const rfcLeido = texto(c.rfc_emisor, 24)?.toUpperCase().replace(/[^A-ZÑ&0-9]/g, "") ?? null;
  const rfc = rfcLeido && RFC.test(rfcLeido) ? rfcLeido : null;
  if (rfcLeido && !rfc) dudosos.add("rfc_emisor");

  const fechaValida = fecha(c.fecha, hoy);
  if (c.fecha != null && !fechaValida) dudosos.add("fecha");

  const total = monto(c.total);
  if (total === null) dudosos.add("total");

  return {
    tipo: opcion(c.tipo, TIPOS, "otro"),
    emisor: texto(c.emisor, 80),
    rfc_emisor: rfc,
    fecha: fechaValida,
    subtotal: monto(c.subtotal),
    iva: monto(c.iva),
    total,
    forma_pago: opcion(c.forma_pago, FORMAS_PAGO, "no_visible"),
    categoria: opcion(c.categoria, CATEGORIAS, "otro"),
    descripcion: texto(c.descripcion, 120),
    campos_dudosos: [...dudosos],
  };
}
