// SOMENTE SERVIDOR. Quem recebe cada e-mail. Usa a chave de serviço porque quem publica (ex.: líder) não enxerga os e-mails dos outros.
// Criança recebe no e-mail do responsável; o mesmo endereço nunca recebe duas vezes.
import { supabaseAdmin } from "@/lib/supabase/admin";
type P = { email: string | null; guardian_email: string | null; status?: string; active?: boolean; notify_email?: boolean };
const pick = (rows: P[]) => [...new Set(rows.filter((r) => r.status === "aprovado" && r.active && r.notify_email !== false).map((r) => (r.guardian_email || r.email || "").toLowerCase()).filter(Boolean))];

export async function allMemberAddresses(): Promise<string[]> {
  const { data } = await supabaseAdmin().from("profiles").select("email,guardian_email,status,active,notify_email").eq("status", "aprovado").eq("active", true).limit(10000);
  return pick((data ?? []) as P[]);
}
export async function ministryAddresses(ministryId: string): Promise<string[]> {
  const { data } = await supabaseAdmin().from("ministry_members").select("profiles!inner(email,guardian_email,status,active,notify_email)").eq("ministry_id", ministryId).limit(10000);
  return pick(((data ?? []) as any[]).map((x) => x.profiles as P));
}
