import { type NextRequest } from "next/server";

import { supabaseServidor } from "@/lib/supabase-servidor";
import { ES_UUID } from "@/lib/uuid";

// Tickets de un dispositivo. El id del dispositivo es un UUID aleatorio que solo conoce ese navegador.
export async function GET(request: NextRequest) {
  const dispositivo = request.nextUrl.searchParams.get("dispositivo") ?? "";
  if (!ES_UUID.test(dispositivo)) return Response.json({ error: "Solicitud incompleta." }, { status: 400 });

  const { data, error } = await supabaseServidor()
    .from("tickets")
    .select("id, created_at, emisor, total, iva, categoria, estado, iva_acreditable")
    .eq("device_id", dispositivo)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("tickets", error);
    return Response.json({ error: "No pude cargar tus tickets." }, { status: 503 });
  }
  return Response.json({ tickets: data });
}
