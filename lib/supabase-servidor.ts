import { createClient } from "@supabase/supabase-js";

// Cliente con la secret key: solo se usa en el servidor (route handlers).
export function supabaseServidor() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY");
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}
