"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { TarjetaVeredicto } from "@/components/TarjetaVeredicto";
import { idDispositivo, prepararImagen } from "@/lib/imagen";
import { evaluar, type Extraccion, type Veredicto } from "@/lib/reglas";

type Resultado = { extraccion: Extraccion; veredicto: Veredicto };
type Fase =
  | { tipo: "inicio" }
  | { tipo: "leyendo"; vista: string }
  | { tipo: "listo"; vista: string; resultado: Resultado }
  | { tipo: "error"; mensaje: string };

const EJEMPLOS = [
  { ruta: "/ejemplos/gasolina-efectivo.svg", nombre: "Gasolina en efectivo" },
  { ruta: "/ejemplos/restaurante-tarjeta.svg", nombre: "Comida con tarjeta" },
  { ruta: "/ejemplos/papeleria-factura.svg", nombre: "Factura de papelería" },
];

const MUESTRA: Extraccion = {
  tipo: "ticket",
  emisor: "GASOLINERA EL TRÉBOL",
  rfc_emisor: "SET980312AB1",
  fecha: "2026-12-08",
  subtotal: 732.53,
  iva: 117.2,
  total: 849.73,
  forma_pago: "efectivo",
  categoria: "combustible",
  descripcion: "Gasolina Magna, 35.42 litros",
  campos_dudosos: [],
};
const VEREDICTO_MUESTRA = evaluar(MUESTRA, new Date("2026-12-10T18:00:00Z"));

const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT;

const PASOS_LECTURA = ["Leyendo tu ticket", "Buscando total y forma de pago", "Aplicando las reglas del SAT"];

function ConTicket({ vista, leyendo, children }: { vista: string; leyendo?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <div className="relative mx-auto w-28 shrink-0 -rotate-3 overflow-hidden rounded-md border border-linea bg-hoja shadow-lg sm:mx-0 sm:mt-6 sm:w-32">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={vista} alt="Ticket analizado" className="block max-h-60 w-full object-cover object-top" />
        {leyendo && (
          <span className="escaner absolute inset-x-0 h-[3px] bg-si shadow-[0_0_14px_3px_rgba(23,102,61,0.55)]" />
        )}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Analizador() {
  const [fase, setFase] = useState<Fase>({ tipo: "inicio" });
  const [paso, setPaso] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const vistaActual = useRef<string | null>(null);
  const ocupado = fase.tipo === "leyendo";

  useEffect(() => {
    if (!ocupado) return;
    const reloj = setInterval(() => setPaso((p) => Math.min(p + 1, PASOS_LECTURA.length - 1)), 1500);
    return () => clearInterval(reloj);
  }, [ocupado]);

  async function analizar(fuente: File | string) {
    if (ocupado) return;
    try {
      const foto = await prepararImagen(fuente);
      if (vistaActual.current) URL.revokeObjectURL(vistaActual.current);
      const vista = URL.createObjectURL(foto);
      vistaActual.current = vista;
      setPaso(0);
      setFase({ tipo: "leyendo", vista });
      panel.current?.scrollIntoView({ behavior: "smooth", block: "start" });

      const cuerpo = new FormData();
      cuerpo.set("imagen", foto, "ticket.jpg");
      cuerpo.set("dispositivo", idDispositivo());
      const res = await fetch("/api/analizar", { method: "POST", body: cuerpo });
      const datos = await res.json().catch(() => null);
      if (!res.ok || !datos?.veredicto) {
        throw new Error(datos?.error ?? "No pude leer el ticket. Intenta de nuevo.");
      }
      setFase({ tipo: "listo", vista, resultado: datos });
      window.dispatchEvent(new Event("cdb:ticket"));
    } catch (e) {
      const mensaje =
        e instanceof TypeError
          ? "Sin conexión. Revisa tu internet e intenta de nuevo."
          : e instanceof Error
            ? e.message
            : "Algo falló. Intenta de nuevo.";
      setFase({ tipo: "error", mensaje });
    }
  }

  const abrirCamara = () => entrada.current?.click();

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14">
      <div className="lg:sticky lg:top-6 lg:pt-4">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-gris">Para freelancers y negocios en México</p>
        <h1 className="mt-4 text-[44px] font-semibold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
          ¿Tu ticket es deducible?
        </h1>
        <p className="mt-5 max-w-md text-lg leading-snug text-gris">
          Tómale foto. En segundos sabes si el SAT te lo acepta, por qué, y qué hacer hoy para no perder el gasto.
        </p>

        <input
          ref={entrada}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(evento) => {
            const archivo = evento.target.files?.[0];
            evento.target.value = "";
            if (archivo) void analizar(archivo);
          }}
        />
        <button
          type="button"
          onClick={abrirCamara}
          disabled={ocupado}
          className="mt-7 inline-flex h-14 cursor-pointer items-center gap-3 rounded-full bg-tinta px-7 text-lg font-medium text-hoja transition hover:bg-tinta/85 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.2-2h6.2l1.2 2h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
            <circle cx="12" cy="12.5" r="3.4" />
          </svg>
          {ocupado ? "Leyendo…" : "Subir foto del ticket"}
        </button>

        <p className="mt-8 text-sm font-medium">¿No traes uno a la mano? Prueba con un ejemplo:</p>
        <div className="mt-3 flex gap-3 sm:gap-4">
          {EJEMPLOS.map((ejemplo) => (
            <button
              key={ejemplo.ruta}
              type="button"
              onClick={() => void analizar(ejemplo.ruta)}
              disabled={ocupado}
              className="group w-24 cursor-pointer text-left disabled:cursor-wait disabled:opacity-60 sm:w-28"
            >
              <span className="block overflow-hidden rounded-md border border-linea bg-hoja shadow-sm transition group-hover:-translate-y-1 group-hover:shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ejemplo.ruta} alt="" className="h-28 w-full object-cover object-top sm:h-32" />
              </span>
              <span className="mt-1.5 block text-xs leading-tight text-gris group-hover:text-tinta">
                {ejemplo.nombre}
              </span>
            </button>
          ))}
        </div>

        {BOT && (
          <p className="mt-6 text-sm text-gris">
            ¿Prefieres chat? Mándale la foto a{" "}
            <a
              href={`https://t.me/${BOT}`}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-tinta underline underline-offset-4"
            >
              @{BOT} en Telegram
            </a>
            .
          </p>
        )}
      </div>

      <div ref={panel} className="scroll-mt-6" aria-live="polite">
        {fase.tipo === "inicio" && (
          <ConTicket vista={EJEMPLOS[0].ruta}>
            <TarjetaVeredicto
              etiqueta="Ejemplo: gasolina pagada en efectivo"
              extraccion={MUESTRA}
              veredicto={VEREDICTO_MUESTRA}
            />
          </ConTicket>
        )}

        {fase.tipo === "leyendo" && (
          <ConTicket vista={fase.vista} leyendo>
            <div className="ticket bg-hoja px-6 pt-6 shadow-[0_24px_48px_-24px_rgba(23,20,15,0.45)]">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-gris">Analizando</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight">{PASOS_LECTURA[paso]}…</p>
              <div className="mt-6 animate-pulse space-y-3">
                <div className="h-3 w-4/5 rounded bg-linea/70" />
                <div className="h-3 w-3/5 rounded bg-linea/70" />
                <div className="h-3 w-2/3 rounded bg-linea/70" />
                <div className="h-3 w-1/2 rounded bg-linea/70" />
              </div>
            </div>
          </ConTicket>
        )}

        {fase.tipo === "listo" && (
          <ConTicket vista={fase.vista}>
            <TarjetaVeredicto extraccion={fase.resultado.extraccion} veredicto={fase.resultado.veredicto} />
            <button
              type="button"
              onClick={abrirCamara}
              className="mt-4 cursor-pointer rounded-full border border-tinta px-5 py-2.5 text-sm font-medium transition hover:bg-tinta hover:text-hoja"
            >
              Analizar otro ticket
            </button>
          </ConTicket>
        )}

        {fase.tipo === "error" && (
          <div className="ticket aparecer bg-hoja px-6 pt-6 shadow-[0_24px_48px_-24px_rgba(23,20,15,0.45)]">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-no">No se pudo</p>
            <p className="mt-2 text-xl font-semibold leading-snug tracking-tight">{fase.mensaje}</p>
            <button
              type="button"
              onClick={abrirCamara}
              className="mt-5 cursor-pointer rounded-full bg-tinta px-5 py-2.5 text-sm font-medium text-hoja transition hover:bg-tinta/85"
            >
              Intentar con otra foto
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
