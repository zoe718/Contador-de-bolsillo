import {
  ETIQUETA_CATEGORIA,
  ETIQUETA_FORMA_PAGO,
  type Campo,
  type Estado,
  type Extraccion,
  type Razon,
  type Veredicto,
} from "@/lib/reglas";

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fechaCorta = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const TONO: Record<Estado, { sello: string; color: string; fondo: string }> = {
  deducible: { sello: "Deducible", color: "text-si", fondo: "bg-si-suave" },
  parcial: { sello: "Solo 8.5%", color: "text-ojo", fondo: "bg-ojo-suave" },
  falta_factura: { sello: "Falta factura", color: "text-ojo", fondo: "bg-ojo-suave" },
  no_deducible: { sello: "No deducible", color: "text-no", fondo: "bg-no-suave" },
  revisar: { sello: "Depende", color: "text-ojo", fondo: "bg-ojo-suave" },
  no_es_ticket: { sello: "Sin ticket", color: "text-gris", fondo: "bg-papel" },
};

const ICONO: Record<Razon["nivel"], { clase: string; trazo: string }> = {
  bloqueo: { clase: "bg-no text-white", trazo: "M4 4l6 6M10 4l-6 6" },
  alerta: { clase: "bg-ojo text-white", trazo: "M7 3.2v4.6M7 10.6v.2" },
  ok: { clase: "bg-si text-white", trazo: "M3.4 7.4l2.4 2.4 4.8-5.6" },
  info: { clase: "bg-linea text-tinta", trazo: "M7 6.4v4.2M7 3.4v.2" },
};

function Icono({ nivel }: { nivel: Razon["nivel"] }) {
  const { clase, trazo } = ICONO[nivel];
  return (
    <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${clase}`}>
      <svg
        viewBox="0 0 14 14"
        className="size-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={trazo} />
      </svg>
    </span>
  );
}

function Dato({ nombre, valor, dudoso }: { nombre: string; valor: string | null; dudoso: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="shrink-0 text-gris">{nombre}</dt>
      <span className="min-w-4 flex-1 border-b border-dotted border-linea" aria-hidden="true" />
      <dd className={`max-w-[65%] truncate text-right ${valor ? "" : "text-gris"}`}>
        {valor ?? "no se lee"}
        {dudoso && valor && (
          <span className="ml-1.5 rounded bg-ojo-suave px-1 py-0.5 text-[10px] font-semibold text-ojo">revisa</span>
        )}
      </dd>
    </div>
  );
}

export function TarjetaVeredicto({
  extraccion: e,
  veredicto: v,
  etiqueta,
}: {
  extraccion: Extraccion;
  veredicto: Veredicto;
  etiqueta?: string;
}) {
  const tono = TONO[v.estado];
  const dudoso = (c: Campo) => e.campos_dudosos.includes(c);
  const dinero = (n: number | null) => (n === null ? null : pesos.format(n));

  let iva: { texto: string; monto: number } | null = null;
  if (e.iva !== null && e.iva > 0 && v.estado !== "no_es_ticket") {
    iva =
      v.estado === "no_deducible"
        ? { texto: "IVA que no podrás acreditar", monto: e.iva }
        : v.estado === "deducible" || v.estado === "parcial"
          ? { texto: "IVA que puedes acreditar", monto: v.iva_acreditable ?? 0 }
          : { texto: "IVA en juego", monto: v.iva_acreditable ?? 0 };
  }

  return (
    <article className="ticket aparecer bg-hoja px-5 pt-5 shadow-[0_24px_48px_-24px_rgba(23,20,15,0.45)] sm:px-6 sm:pt-6">
      {etiqueta && (
        <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-gris">{etiqueta}</p>
      )}

      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[26px] font-semibold leading-[1.1] tracking-tight sm:text-3xl">{v.titulo}</h2>
        <span className={`sello mt-1 ${tono.color}`}>{tono.sello}</span>
      </div>
      <p className="mt-2 text-[15px] leading-snug text-gris">{v.resumen}</p>

      {iva && (
        <div className={`mt-4 flex items-baseline justify-between gap-3 rounded-lg px-3.5 py-2.5 ${tono.fondo}`}>
          <span className="text-sm font-medium">{iva.texto}</span>
          <span className={`font-mono text-lg font-semibold tabular-nums ${tono.color}`}>
            {pesos.format(iva.monto)}
          </span>
        </div>
      )}

      {v.razones.length > 0 && (
        <ul className="mt-5 space-y-3.5">
          {v.razones.map((r) => (
            <li key={r.titulo} className="flex gap-3">
              <Icono nivel={r.nivel} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-snug">{r.titulo}</p>
                <p className="mt-0.5 text-sm leading-snug text-gris">{r.detalle}</p>
                {r.fundamento && (
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-wide text-gris/80">{r.fundamento}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {v.pasos.length > 0 && (
        <div className="mt-5 border-t border-dashed border-linea pt-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-gris">Qué hacer ahora</p>
          <ol className="mt-2 space-y-2">
            {v.pasos.map((paso, i) => (
              <li key={paso} className="flex gap-2.5 text-[15px] leading-snug">
                <span className="font-mono font-semibold tabular-nums">{i + 1}.</span>
                <span>{paso}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {v.estado !== "no_es_ticket" && (
        <div className="mt-5 border-t border-dashed border-linea pt-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-gris">Lo que leí en tu ticket</p>
          <dl className="mt-2 space-y-1.5 font-mono text-[13px]">
            <Dato nombre="Comercio" valor={e.emisor} dudoso={dudoso("emisor")} />
            <Dato nombre="RFC" valor={e.rfc_emisor} dudoso={dudoso("rfc_emisor")} />
            <Dato
              nombre="Fecha"
              valor={e.fecha ? fechaCorta.format(new Date(`${e.fecha}T12:00:00Z`)) : null}
              dudoso={dudoso("fecha")}
            />
            <Dato nombre="Total" valor={dinero(e.total)} dudoso={dudoso("total")} />
            <Dato nombre="IVA" valor={dinero(e.iva)} dudoso={dudoso("iva")} />
            <Dato
              nombre="Pago"
              valor={e.forma_pago === "no_visible" ? null : ETIQUETA_FORMA_PAGO[e.forma_pago]}
              dudoso={dudoso("forma_pago")}
            />
            <Dato nombre="Gasto" valor={ETIQUETA_CATEGORIA[e.categoria]} dudoso={dudoso("categoria")} />
            <Dato
              nombre="Comprobante"
              valor={e.tipo === "factura" ? "Factura (CFDI)" : "Ticket"}
              dudoso={dudoso("tipo")}
            />
          </dl>
        </div>
      )}

      <p className="mt-5 text-xs leading-snug text-gris">
        Orientación con reglas de la Ley del ISR y del IVA (versión {v.reglas_version}). No sustituye a tu contador.
      </p>
    </article>
  );
}
