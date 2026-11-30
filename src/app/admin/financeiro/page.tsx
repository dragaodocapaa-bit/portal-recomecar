import { requireFinance } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Empty } from "@/components/ui";
import { MoneyBars } from "@/components/Charts";
import { PdfButton } from "@/components/PdfButton";
import { addTransaction, deleteTransaction, addCategory } from "@/app/actions";
import { brl, fmtDate, MONTHS } from "@/lib/utils";
export default async function Page({ searchParams: sp }: { searchParams: { de?: string; ate?: string; tipo?: string } }) {
  const { sb } = await requireFinance(); const y = new Date().getFullYear();
  const de = sp.de || `${y}-01-01`; const ate = sp.ate || `${y}-12-31`;
  const [cats, all, per] = await Promise.all([
    sb.from("financial_categories").select("*").order("name"),
    sb.from("financial_transactions").select("type,amount").limit(100000),
    (() => { let q = sb.from("financial_transactions").select("*,financial_categories(name)").gte("occurred_on", de).lte("occurred_on", ate).order("occurred_on", { ascending: false }).limit(1000); if (sp.tipo) q = q.eq("type", sp.tipo); return q; })(),
  ]);
  const sum = (l: any[], t: string) => l.filter((x) => x.type === t).reduce((a, x) => a + Number(x.amount), 0);
  const saldo = sum(all.data ?? [], "receita") - sum(all.data ?? [], "despesa"); const rows = per.data ?? [];
  const rec = sum(rows, "receita"), des = sum(rows, "despesa");
  const months: Record<string, { label: string; receita: number; despesa: number }> = {};
  [...rows].reverse().forEach((r: any) => { const k = r.occurred_on.slice(0, 7); months[k] ||= { label: `${MONTHS[Number(k.slice(5)) - 1].slice(0, 3)}/${k.slice(2, 4)}`, receita: 0, despesa: 0 }; months[k][r.type as "receita" | "despesa"] += Number(r.amount); });
  const exportQs = new URLSearchParams({ de, ate }).toString();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Financeiro</h1><div className="flex gap-2"><a className="btn-ghost" href={`/admin/export/finance?${exportQs}`}>Exportar Excel</a>
        <PdfButton file="financeiro.pdf" title={`Relatório financeiro ${fmtDate(de + "T12:00:00-03:00")} a ${fmtDate(ate + "T12:00:00-03:00")}`} sections={[{ heading: "Resumo", head: ["Receitas", "Despesas", "Resultado do período"], rows: [[brl(rec), brl(des), brl(rec - des)]] }, { heading: "Movimentações", head: ["Data", "Tipo", "Categoria", "Descrição", "Valor"], rows: rows.map((r: any) => [fmtDate(r.occurred_on + "T12:00:00-03:00"), r.type, r.financial_categories?.name ?? "-", r.description ?? "", brl(Number(r.amount))]) }]} /></div></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-5"><p className="text-sm text-ink/60">Saldo atual (todo o histórico)</p><p className={`font-display text-3xl ${saldo < 0 ? "text-red-700" : "text-pine"}`}>{brl(saldo)}</p></div>
        <div className="card p-5"><p className="text-sm text-ink/60">Receitas no período</p><p className="font-display text-3xl">{brl(rec)}</p></div>
        <div className="card p-5"><p className="text-sm text-ink/60">Despesas no período</p><p className="font-display text-3xl">{brl(des)}</p></div></div>
      <form className="card grid gap-3 p-4 sm:grid-cols-4"><input type="date" name="de" defaultValue={de} className="input" aria-label="De" /><input type="date" name="ate" defaultValue={ate} className="input" aria-label="Até" />
        <select name="tipo" defaultValue={sp.tipo ?? ""} className="input"><option value="">Receitas e despesas</option><option value="receita">Só receitas</option><option value="despesa">Só despesas</option></select><button className="btn">Filtrar período</button></form>
      <section className="card p-5"><h2 className="mb-2 text-xl">Receitas e despesas por mês</h2>{Object.keys(months).length ? <MoneyBars data={Object.values(months)} /> : <p className="py-10 text-center text-sm text-ink/60">Sem movimentações no período.</p>}</section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-3 text-xl">Novo lançamento</h2>
          <ActionForm action={addTransaction} success="Lançamento registrado" resetOnSuccess className="grid gap-3 sm:grid-cols-2">
            <select name="type" required className="input"><option value="receita">Receita</option><option value="despesa">Despesa</option></select>
            <input name="amount" required inputMode="decimal" placeholder="Valor (ex.: 1.250,00)" className="input" />
            <select name="category_id" className="input"><option value="">Sem categoria</option>{(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}</select>
            <input type="date" name="occurred_on" defaultValue={new Date().toISOString().slice(0, 10)} className="input" />
            <input name="description" placeholder="Descrição" className="input sm:col-span-2" /><div className="sm:col-span-2"><Submit>Registrar</Submit></div></ActionForm></section>
        <section className="card p-5"><h2 className="mb-3 text-xl">Nova categoria</h2>
          <ActionForm action={addCategory} success="Categoria criada" resetOnSuccess className="flex flex-wrap gap-2"><input name="name" required placeholder="Nome" className="input !w-auto flex-1" /><select name="type" className="input !w-auto"><option value="receita">Receita</option><option value="despesa">Despesa</option></select><Submit>Criar</Submit></ActionForm></section></div>
      <section><h2 className="mb-3 text-xl">Histórico de movimentações</h2>
        {rows.length === 0 ? <Empty title="Nenhuma movimentação" hint="Registre receitas e despesas para acompanhar o caixa." /> :
          <ul className="card divide-y divide-line">{rows.map((r: any) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{r.description || r.financial_categories?.name || "Sem descrição"}</p><p className="text-sm text-ink/60">{fmtDate(r.occurred_on + "T12:00:00-03:00")} · {r.financial_categories?.name ?? "Sem categoria"}</p></div>
              <p className={`font-display text-lg ${r.type === "receita" ? "text-pine" : "text-red-700"}`}>{r.type === "receita" ? "+" : "−"} {brl(Number(r.amount))}</p>
              <ConfirmButton action={deleteTransaction.bind(null, r.id)} label="Excluir" message="Excluir este lançamento?" /></li>))}</ul>}</section>
    </div>);
}
