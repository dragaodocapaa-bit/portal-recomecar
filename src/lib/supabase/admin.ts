// SOMENTE SERVIDOR. Nunca importe em componente "use client" e nunca use prefixo NEXT_PUBLIC na chave.
import { createClient } from "@supabase/supabase-js";
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("O servidor ainda não está configurado para criar contas de integrantes (SUPABASE_SERVICE_ROLE_KEY).");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
