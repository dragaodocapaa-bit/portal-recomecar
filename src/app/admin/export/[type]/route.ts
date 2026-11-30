import * as XLSX from "xlsx";
import { requireAdmin, requireFinance } from "@/lib/auth";
import { MONTHS } from "@/lib/utils";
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
  const { sb } = await requireAdmin();
  if (params.type === "members") { const { data } = await sb.from("profiles").select("*").order("full_name"); return send((data ?? []).map((p) => ({ Nome: p.full_name, Email: p.email, Telefone: p.phone, Nascimento: p.birth_date, Endereço: p.address, CEP: p.cep, Cidade: p.city, UF: p.state, Ativo: p.active ? "Sim" : "Não", Cadastro: p.created_at?.slice(0, 10) })), "membros"); }
  if (params.type === "families") { const { data } = await sb.from("family_members").select("full_name,relationship,birth_date,families(name,phone,address)").order("family_id"); return send((data ?? []).map((m: any) => ({ Família: m.families?.name, Integrante: m.full_name, Parentesco: m.relationship, Nascimento: m.birth_date, Telefone: m.families?.phone, Endereço: m.families?.address })), "familias"); }
  if (params.type === "report") {
    const ano = Number(u.searchParams.get("ano")) || new Date().getFullYear(); const { data } = await sb.from("profiles").select("created_at").limit(100000);
    return send(MONTHS.map((m, i) => ({ Mês: m, "Novos cadastros": (data ?? []).filter((p) => { const d = new Date(p.created_at); return d.getFullYear() === ano && d.getMonth() === i; }).length })), `relatorio-${ano}`);
  }
  return new Response("Não encontrado", { status: 404 });
}
