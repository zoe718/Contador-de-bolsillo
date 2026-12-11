import assert from "node:assert/strict";
import { test } from "node:test";

import { evaluar } from "./reglas.ts";
import type { Extraccion } from "./reglas.ts";
import { dispositivoDeChat, elegirImagen, mensajeVeredicto } from "./telegram.ts";
import { ES_UUID } from "./uuid.ts";

const HOY = new Date("2026-12-10T18:00:00Z");
const GASOLINA: Extraccion = {
  tipo: "ticket",
  emisor: "GASOLINERA EL TRÉBOL",
  rfc_emisor: "SET980312AB1",
  fecha: "2026-12-08",
  subtotal: 732.53,
  iva: 117.2,
  total: 849.73,
  forma_pago: "efectivo",
  categoria: "combustible",
  descripcion: null,
  campos_dudosos: [],
};

test("mensaje: gasolina en efectivo dice el veredicto, el IVA perdido, el fundamento y el paso a seguir", () => {
  const texto = mensajeVeredicto(GASOLINA, evaluar(GASOLINA, HOY));
  assert.ok(texto.startsWith("NO ES DEDUCIBLE"));
  assert.match(texto, /GASOLINERA EL TRÉBOL/);
  assert.match(texto, /\$849\.73/);
  assert.match(texto, /IVA que no podrás acreditar: \$117\.20/);
  assert.match(texto, /LISR art\. 27, fracción III/);
  assert.match(texto, /1\. La próxima carga págala con tarjeta/);
  assert.match(texto, /No sustituye a tu contador/);
});

test("mensaje: lo que no es comprobante pide otra foto y no muestra datos fiscales", () => {
  const otro: Extraccion = { ...GASOLINA, tipo: "otro" };
  const texto = mensajeVeredicto(otro, evaluar(otro, HOY));
  assert.ok(texto.startsWith("NO PARECE UN TICKET"));
  assert.doesNotMatch(texto, /IVA/);
  assert.doesNotMatch(texto, /TRÉBOL/);
});

test("mensaje: un dato que no se leyó se dice, no se inventa", () => {
  const sinTotal: Extraccion = { ...GASOLINA, total: null, emisor: null, campos_dudosos: ["total"] };
  const texto = mensajeVeredicto(sinTotal, evaluar(sinTotal, HOY));
  assert.match(texto, /total: no se lee/i);
  assert.doesNotMatch(texto, /\$849\.73/);
});

test("imagen: de varias fotos toma la más grande que no pasa del límite", () => {
  const elegida = elegirImagen(
    {
      photo: [
        { file_id: "chica", file_size: 20_000 },
        { file_id: "mediana", file_size: 300_000 },
        { file_id: "enorme", file_size: 9_000_000 },
      ],
    },
    4_000_000,
  );
  assert.deepEqual(elegida, { fileId: "mediana", mediaType: "image/jpeg" });
});

test("imagen: acepta un documento que es imagen y rechaza un PDF", () => {
  assert.deepEqual(elegirImagen({ document: { file_id: "doc", mime_type: "image/png", file_size: 1000 } }, 4_000_000), {
    fileId: "doc",
    mediaType: "image/png",
  });
  assert.equal(elegirImagen({ document: { file_id: "pdf", mime_type: "application/pdf", file_size: 1000 } }, 4_000_000), null);
});

test("imagen: un mensaje sin foto no tiene imagen", () => {
  assert.equal(elegirImagen({ text: "hola" }, 4_000_000), null);
});

test("dispositivo: cada chat tiene un UUID válido, estable y distinto", () => {
  const a = dispositivoDeChat(123456789);
  assert.match(a, ES_UUID);
  assert.equal(a, dispositivoDeChat(123456789));
  assert.notEqual(a, dispositivoDeChat(987654321));
});
