import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { GrowthLine, SimpleBars, TitheBars } from "@/components/Charts";
import { PdfButton } from "@/components/PdfButton";
import type { ReportSection } from "@/lib/reportPdf";
import { MONTHS, brl } from "@/lib/utils";
import { addMonths, currentMonthKey, isMonthKey, loadDataset, longLabel, memberLines, monthStats, monthsEndingAt, pct, pctPlain, shortLabel } from "@/lib/tithes";
const plain = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type TitheBlock = { dm: string; stats: ReturnType<typeof monthStats>; st: ReturnType<typeof monthStats>[number]; payers: ReturnType<typeof memberLines>; non: ReturnType<typeof memberLines> };
export default async function Page({ searchParams }: { searchParams: { ano?: string; dm?: string } }) {
  const { sb, canFinance } = await requireAdmin(); const ano = Number(searchParams.ano) || new Date().getFullYear();
  const { data: profs } = await sb.from("profiles").select("created_at,birth_date,active").limit(100000);
  const P = profs ?? []; const prior = P.filter((p) => new Date(p.created_at).getFullYear() < ano).length;
  let acc = prior; const growth = MONTHS.map((n, i) => { const v = P.filter((p) => { const d = new Date(p.created_at); return d.getFullYear() === ano && d.getMonth() === i; }).length; acc += v; return { label: n.slice(0, 3), value: v, total: acc }; });
  const bdays = MONTHS.map((n, i) => ({ label: n.slice(0, 3), value: P.filter((p) => p.birth_date && Number(p.birth_date.slice(5, 7)) === i + 1).length }));
  const newYear = growth.reduce((a, g) => a + g.value, 0);
  const kpis: [string, number][] = [["Membros cadastrados", P.length], ["Membros ativos", P.filter((p) => p.active).length], [`Novos cadastros em ${ano}`, newYear]];

  // ---------- Dízimos (só administrador com permissão financeira) ----------
  let tithe: TitheBlock | null = null;
  if (canFinance) {
    const cur = currentMonthKey(); const dm = isMonthKey(searchParams.dm) && searchParams.dm <= cur ? searchParams.dm : cur;
    const ds = await loadDataset(sb, addMonths(dm, -5), dm); const stats = monthStats(ds, monthsEndingAt(dm, 6)); const lines = memberLines(ds, [dm]);
    tithe = { dm, stats, st: stats[stats.length - 1], payers: lines.filter((l) => l.months > 0), non: lines.filter((l) => l.months === 0 && l.active) };
  }
  const summary: [string, string | number][] = [...kpis];
  if (tithe) summary.push([`Dízimos em ${shortLabel(tithe.dm)}`, brl(tithe.st.total)], ["Dizimistas", tithe.st.payers], ["Não dizimaram", tithe.st.missing]);
  const sections: ReportSection[] = [
    { heading: "Crescimento mensal", head: ["Mês", "Novos cadastros", "Total acumulado"], rows: growth.map((g, i) => [MONTHS[i], g.value, g.total]), foot: ["Total no ano", newYear, growth[11].total] },
    { heading: "Aniversariantes por mês", head: ["Mês", "Quantidade"], rows: bdays.map((b, i) => [MONTHS[i], b.value]), foot: ["Total", bdays.reduce((s, b) => s + b.value, 0)] },
  ];
  if (tithe) sections.push(
    { heading: "Dízimos: últimos 6 meses", head: ["Mês", "Total (R$)", "Dizimistas", "Não dizimaram", "Adesão", "Variação"], rows: tithe.stats.map((s) => [shortLabel(s.key), plain(s.total), s.payers, s.missing, pctPlain(s.adherence), pct(s.delta)]) },
    { heading: `Dizimistas de ${longLabel(tithe.dm)}`, head: ["Nome", "Valor (R$)"], rows: tithe.payers.length ? tithe.payers.map((l) => [l.name + (l.active ? "" : " (inativo)"), plain(l.total)]) : [["Nenhum dízimo registrado neste mês.", ""]], foot: ["Total", plain(tithe.st.total)] },
    { heading: `Membros que não dizimaram em ${longLabel(tithe.dm)}`, head: ["Nº", "Nome"], rows: tithe.non.length ? tithe.non.map((l, i) => [i + 1, l.name]) : [["", "Todos os membros ativos dizimaram."]] });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Relatórios</h1>
        <div className="flex flex-wrap gap-2"><form className="flex gap-2">{tithe && <input type="hidden" name="dm" value={tithe.dm} />}<input type="number" name="ano" defaultValue={ano} min={2000} max={2100} className="input !w-28" aria-label="Ano" /><button className="btn-ghost">Aplicar</button></form>
          <a className="btn-ghost" href={`/admin/export/report?ano=${ano}`}>Exportar Excel</a>
          <PdfButton file={`relatorio-membros-${ano}.pdf`} title="Relatório de Membros" subtitle={tithe ? `Ano de ${ano}  |  Dízimos de ${longLabel(tithe.dm)}` : `Ano de ${ano}`} summary={summary} sections={sections} /></div></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{kpis.map(([l, v]) => <div key={l} className="card p-4"><p className="font-display text-3xl">{v}</p><p className="text-xs text-ink/60">{l}</p></div>)}</div>
      <section className="card p-5"><h2 className="mb-2 text-xl">Crescimento mensal — {ano}</h2><GrowthLine data={growth} /></section>
      <div className="grid gap-6">
        <section className="card p-5"><h2 className="mb-2 text-xl">Aniversariantes por mês</h2><SimpleBars data={bdays} color="#9A9A9A" /></section>
      </div>

      {tithe && (
        <section className="card space-y-5 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-xl">Dízimos — {longLabel(tithe.dm)}</h2><p className="text-sm text-ink/60">Quem dizimou e quem não dizimou. Só aparece para administradores com permissão financeira.</p></div>
            <div className="flex flex-wrap items-end gap-2">
              <form className="flex items-end gap-2"><input type="hidden" name="ano" value={ano} /><div><label className="label">Mês</label><input type="month" name="dm" defaultValue={tithe.dm} max={currentMonthKey()} className="input !w-44" required /></div><button className="btn-ghost">Ver mês</button></form>
              <Link className="btn" href={`/admin/dizimos?mes=${tithe.dm}`}>Registrar dízimos</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {([["Arrecadado", brl(tithe.st.total)], ["Dizimistas", String(tithe.st.payers)], ["Não dizimaram", String(tithe.st.missing)], ["Adesão", pctPlain(tithe.st.adherence)]] as [string, string][]).map(([l, v]) => <div key={l} className="rounded-xl bg-mist p-4"><p className="font-display text-2xl">{v}</p><p className="text-xs text-ink/60">{l}</p></div>)}</div>
          <TitheBars data={tithe.stats.map((s) => ({ label: s.label, value: s.total, payers: s.payers }))} />
          <div className="grid gap-5 md:grid-cols-2">
            <div><h3 className="mb-2 text-lg">Dizimistas ({tithe.payers.length})</h3>
              {tithe.payers.length === 0 ? <p className="text-sm text-ink/60">Nenhum dízimo registrado neste mês.</p> : <ul className="divide-y divide-line rounded-xl border border-line">{tithe.payers.map((l) => <li key={l.id ?? l.name} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="truncate">{l.name}{!l.active && <span className="ml-1 text-xs text-ink/50">(inativo)</span>}</span><b className="shrink-0">{brl(l.total)}</b></li>)}</ul>}</div>
            <div><h3 className="mb-2 text-lg">Não dizimaram ({tithe.non.length})</h3>
              {tithe.non.length === 0 ? <p className="text-sm text-ink/60">Todos os membros ativos dizimaram.</p> : <ul className="divide-y divide-line rounded-xl border border-line">{tithe.non.map((l) => <li key={l.id} className="px-3 py-2 text-sm">{l.name}</li>)}</ul>}</div>
          </div>
          <p className="text-xs text-ink/50">Para comparar vários meses (3, 6, 9 ou 12), abra <Link className="font-semibold underline" href={`/admin/dizimos?mes=${tithe.dm}&per=6&aba=analise`}>Dízimos → Comparativos</Link>.</p>
        </section>)}
    </div>);
}
