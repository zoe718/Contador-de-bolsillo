import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizar } from "./normalizar.ts";
import { evaluar } from "./reglas.ts";
import type { Extraccion } from "./reglas.ts";

const HOY = new Date("2026-12-10T18:00:00Z");

function ticket(cambios: Partial<Extraccion> = {}): Extraccion {
  return {
    tipo: "ticket",
    emisor: "Comercio de prueba",
    rfc_emisor: null,
    fecha: "2026-12-08",
    subtotal: null,
    iva: 16,
    total: 116,
    forma_pago: "tarjeta_debito",
    categoria: "papeleria_oficina",
    descripcion: null,
    campos_dudosos: [],
    ...cambios,
  };
}

test("gasolina en efectivo no es deducible, sin importar el monto ni la factura", () => {
  for (const tipo of ["ticket", "factura"] as const) {
    const v = evaluar(ticket({ tipo, categoria: "combustible", forma_pago: "efectivo", total: 300, iva: 41.38 }), HOY);
    assert.equal(v.estado, "no_deducible");
    assert.equal(v.porcentaje, 0);
    assert.equal(v.iva_acreditable, 0);
    assert.equal(v.razones[0].nivel, "bloqueo");
  }
});

test("gasolina con tarjeta y solo ticket: falta la factura", () => {
  const v = evaluar(ticket({ categoria: "combustible", forma_pago: "tarjeta_credito", total: 849.73, iva: 117.2 }), HOY);
  assert.equal(v.estado, "falta_factura");
  assert.equal(v.porcentaje, 100);
  assert.equal(v.iva_acreditable, 117.2);
});

test("efectivo: el límite es mayor a $2,000, no igual", () => {
  assert.equal(evaluar(ticket({ tipo: "factura", forma_pago: "efectivo", total: 2000 }), HOY).estado, "deducible");
  assert.equal(evaluar(ticket({ tipo: "factura", forma_pago: "efectivo", total: 2000.01 }), HOY).estado, "no_deducible");
});

test("restaurante con tarjeta y factura: solo 8.5%, también del IVA", () => {
  const v = evaluar(
    ticket({ tipo: "factura", categoria: "restaurante", forma_pago: "tarjeta_credito", total: 775, iva: 106.9 }),
    HOY,
  );
  assert.equal(v.estado, "parcial");
  assert.equal(v.porcentaje, 8.5);
  assert.equal(v.iva_acreditable, 9.09);
});

test("restaurante en efectivo o por transferencia no es deducible", () => {
  for (const forma_pago of ["efectivo", "transferencia"] as const) {
    assert.equal(evaluar(ticket({ tipo: "factura", categoria: "restaurante", forma_pago }), HOY).estado, "no_deducible");
  }
});

test("factura pagada con tarjeta de un gasto de negocio: deducible", () => {
  const v = evaluar(ticket({ tipo: "factura", forma_pago: "tarjeta_credito", total: 1583.4, iva: 218.4 }), HOY);
  assert.equal(v.estado, "deducible");
  assert.equal(v.iva_acreditable, 218.4);
});

test("gasto personal queda por revisar aunque tenga factura", () => {
  assert.equal(evaluar(ticket({ tipo: "factura", categoria: "ropa" }), HOY).estado, "revisar");
});

test("si no se ve la forma de pago y el monto importa, no se afirma que es deducible", () => {
  assert.equal(evaluar(ticket({ tipo: "factura", forma_pago: "no_visible", total: 5000 }), HOY).estado, "revisar");
  assert.equal(
    evaluar(ticket({ tipo: "factura", categoria: "combustible", forma_pago: "no_visible" }), HOY).estado,
    "revisar",
  );
  assert.equal(evaluar(ticket({ tipo: "factura", forma_pago: "no_visible", total: 500 }), HOY).estado, "deducible");
});

test("ticket de un mes anterior avisa que quizá ya no lo facturan", () => {
  const v = evaluar(ticket({ fecha: "2026-11-28" }), HOY);
  assert.ok(v.razones.some((r) => r.titulo.includes("mes anterior")));
});

test("lo que no es comprobante no recibe veredicto fiscal", () => {
  assert.equal(evaluar(ticket({ tipo: "otro" }), HOY).estado, "no_es_ticket");
});

test("sin IVA leído no se calcula IVA acreditable", () => {
  assert.equal(evaluar(ticket({ tipo: "factura", iva: null }), HOY).iva_acreditable, null);
});

test("normalizar: descarta lo inválido en vez de inventarlo", () => {
  const e = normalizar(
    {
      tipo: "recibo raro",
      emisor: "  Gasolinera   El Trébol ",
      rfc_emisor: "set-980312-ab1",
      fecha: "2027-05-01",
      subtotal: "732.53",
      iva: -5,
      total: Number.NaN,
      forma_pago: "bitcoin",
      categoria: "combustible",
      campos_dudosos: ["total", "inventado"],
    },
    HOY,
  );
  assert.equal(e.tipo, "otro");
  assert.equal(e.emisor, "Gasolinera El Trébol");
  assert.equal(e.rfc_emisor, "SET980312AB1");
  assert.equal(e.fecha, null);
  assert.equal(e.subtotal, null);
  assert.equal(e.iva, null);
  assert.equal(e.total, null);
  assert.equal(e.forma_pago, "no_visible");
  assert.deepEqual([...e.campos_dudosos].sort(), ["fecha", "total"]);
});

test("normalizar: RFC con formato inválido queda vacío y dudoso", () => {
  const e = normalizar({ tipo: "ticket", rfc_emisor: "ABC123", total: 100.456 }, HOY);
  assert.equal(e.rfc_emisor, null);
  assert.ok(e.campos_dudosos.includes("rfc_emisor"));
  assert.equal(e.total, 100.46);
});
