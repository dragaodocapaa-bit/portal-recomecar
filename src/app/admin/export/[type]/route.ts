import * as XLSX from "xlsx";
import { requireAdmin, requireFinance } from "@/lib/auth";
import { MONTHS } from "@/lib/utils";
import { PERIODS, currentMonthKey, isMonthKey, loadDataset, memberLines, monthsEndingAt, shortLabel } from "@/lib/tithes";
const send = (rows: Record<string, unknown>[], name: string) => {
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Aviso: "Sem dados" }]), "Dados");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return new Response(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}.xlsx"` } });
};
export async function GET(req: Request, { params }: { params: { type: string } }) {
  const u = new URL(req.url);
  if (params.type === "finance") {
    const { sb } = await requireFinance(); const y = new Date().getFullYear();
    const { data } = await sb.from("financial_transactions").select("*,financial_categories(name)").gte("occurred_on", u.searchParams.get("de") || `${y}-01-01`).lte("occurred_on", u.searchParams.get("ate") || `${y}-12-31`).order("occurred_on");
    return send((data ?? []).map((r: any) => ({ Data: r.occurred_on, Tipo: r.type, Categoria: r.financial_categories?.name ?? "", Descrição: r.description ?? "", Valor: Number(r.amount) })), "financeiro");
  }
  if (params.type === "tithes") {
    const { sb } = await requireFinance(); const cur = currentMonthKey();
    const m = u.searchParams.get("mes"); const mes = isMonthKey(m) && m <= cur ? m : cur;
    const p = Number(u.searchParams.get("per")); const per = (PERIODS as readonly number[]).includes(p) ? p : 1;
    const keys = monthsEndingAt(mes, per); const ds = await loadDataset(sb, keys[0], keys[keys.length - 1]);
    return send(memberLines(ds, keys).map((l) => ({ Nome: l.name, Situação: l.months > 0 ? "Dizimou" : "Não dizimou", ...Object.fromEntries(keys.map((k) => [shortLabel(k), l.byMonth[k] ?? 0])), Total: l.total, "Meses que dizimou": l.months, "Membro ativo": l.active ? "Sim" : "Não" })), `dizimos-${mes}${per > 1 ? `-${per}-meses` : ""}`);
  }
  const { sb } = await requireAdmin();
  if (params.type === "members") { const { data } = await sb.from("profiles").select("*").order("full_name"); return send((data ?? []).map((p) => ({ Nome: p.full_name, Email: p.email, Telefone: p.phone, Nascimento: p.birth_date, Sexo: p.gender === "M" ? "Masculino" : p.gender === "F" ? "Feminino" : "", "E-mail do responsável (criança)": p.guardian_email ?? "", Endereço: p.address, CEP: p.cep, Cidade: p.city, UF: p.state, Ativo: p.active ? "Sim" : "Não", Cadastro: p.created_at?.slice(0, 10) })), "membros"); }
  if (params.type === "report") {
    const ano = Number(u.searchParams.get("ano")) || new Date().getFullYear(); const { data } = await sb.from("profiles").select("created_at").limit(100000);
    return send(MONTHS.map((m, i) => ({ Mês: m, "Novos cadastros": (data ?? []).filter((p) => { const d = new Date(p.created_at); return d.getFullYear() === ano && d.getMonth() === i; }).length })), `relatorio-${ano}`);
  }
  return new Response("Não encontrado", { status: 404 });
}
