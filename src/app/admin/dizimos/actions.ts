"use server";
import { revalidatePath } from "next/cache";
import { requireFinance } from "@/lib/auth";
import { currentMonthKey, isMonthKey, parseMoney } from "@/lib/tithes";

type R = { error?: string; ok?: boolean };
const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const guard = async (fn: () => Promise<void>): Promise<R> => {
  try { await fn(); return { ok: true }; } catch (e: any) { if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e; return { error: e instanceof Error ? e.message : "Não foi possível concluir a ação." }; }
};
const refresh = () => { revalidatePath("/admin/dizimos"); revalidatePath("/admin/relatorios"); revalidatePath("/admin/membros/[id]", "page"); };

// Registra (ou atualiza) o dízimo de um membro em um mês. Só administrador com permissão financeira.
export async function saveTithe(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireFinance();
  const memberId = str(fd, "member_id"); const mes = str(fd, "mes"); const amount = parseMoney(str(fd, "amount"));
  if (!memberId) throw new Error("Membro não informado.");
  if (!isMonthKey(mes)) throw new Error("Mês inválido.");
  if (mes > currentMonthKey()) throw new Error("Não é possível registrar dízimo de um mês futuro.");
  if (!(amount > 0)) throw new Error("Informe um valor maior que zero (ex.: 150,00).");
  if (amount > 1_000_000) throw new Error("Valor muito alto. Confira o número digitado.");
  const { data: m } = await sb.from("profiles").select("full_name").eq("id", memberId).maybeSingle();
  if (!m) throw new Error("Membro não encontrado.");
  const { error } = await sb.from("tithes").upsert(
    { member_id: memberId, member_name: m.full_name, ref_month: `${mes}-01`, amount, created_by: user.id, updated_at: new Date().toISOString() },
    { onConflict: "member_id,ref_month" });
  if (error) throw new Error("Você não tem permissão ou os dados são inválidos.");
  refresh();
}); }

export async function deleteTithe(id: string) { return guard(async () => {
  const { sb } = await requireFinance();
  const { error } = await sb.from("tithes").delete().eq("id", id);
  if (error) throw new Error("Você não tem permissão ou os dados são inválidos.");
  refresh();
}); }
