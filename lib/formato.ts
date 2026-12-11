import type { Extraccion, Veredicto } from "./reglas.ts";

export const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

// El dato de IVA que se destaca junto al veredicto, igual en la web y en Telegram.
export function ivaDestacado(e: Extraccion, v: Veredicto): { texto: string; monto: number } | null {
  if (e.iva === null || e.iva <= 0 || v.estado === "no_es_ticket") return null;
  if (v.estado === "no_deducible") return { texto: "IVA que no podrás acreditar", monto: e.iva };
  if (v.estado === "deducible" || v.estado === "parcial") {
    return { texto: "IVA que puedes acreditar", monto: v.iva_acreditable ?? 0 };
  }
  return { texto: "IVA en juego", monto: v.iva_acreditable ?? 0 };
}
