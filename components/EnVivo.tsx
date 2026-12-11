"use client";

import { useEffect, useState } from "react";

import { TONO } from "@/components/TarjetaVeredicto";
import { ETIQUETA_CATEGORIA, ETIQUETA_ESTADO, type Categoria, type Estado } from "@/lib/reglas";
import { supabaseNavegador } from "@/lib/supabase-navegador";

type Actividad = { id: string; categoria: string; estado: string; total: number | null };

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const CAMPOS = "id, categoria, estado, total";

// Muro en vivo: cada ticket analizado por cualquier persona aparece aquí al instante (Supabase Realtime).
export function EnVivo() {
  const [items, setItems] = useState<Actividad[]>([]);
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    const supabase = supabaseNavegador();
    if (!supabase) return;
    let vivo = true;

    supabase
      .from("actividad")
      .select(CAMPOS, { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data, count }) => {
        if (!vivo || !data) return;
        setItems(data);
        setTotal(count ?? data.length);
      });

    const canal = supabase
      .channel("actividad-en-vivo")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "actividad" }, (cambio) => {
        const nuevo = cambio.new as Actividad;
        setItems((previos) => [nuevo, ...previos.filter((p) => p.id !== nuevo.id)].slice(0, 6));
        setTotal((n) => (n ?? 0) + 1);
      })
      .subscribe();

    return () => {
      vivo = false;
      void supabase.removeChannel(canal);
    };
  }, []);

  if (total === null || items.length === 0) return null;

  return (
    <section className="mt-16 border-t border-linea pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-si opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-si" />
          </span>
          En vivo
        </h2>
        <p className="font-mono text-sm tabular-nums text-gris">
          {total} {total === 1 ? "ticket analizado" : "tickets analizados"}
        </p>
      </div>
      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const tono = TONO[item.estado as Estado] ?? TONO.revisar;
          return (
            <li
              key={item.id}
              className="aparecer flex items-center justify-between gap-3 rounded-lg border border-linea bg-hoja px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {ETIQUETA_CATEGORIA[item.categoria as Categoria] ?? "Otro gasto"}
                </p>
                <p className={`text-xs font-semibold ${tono.color}`}>
                  {ETIQUETA_ESTADO[item.estado as Estado] ?? "Por revisar"}
                </p>
              </div>
              {item.total !== null && (
                <span className="font-mono text-sm tabular-nums">{pesos.format(item.total)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
