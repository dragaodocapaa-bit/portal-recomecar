import { requireAdmin } from "@/lib/auth";
import { GrowthLine, SimpleBars } from "@/components/Charts";
import { PdfButton } from "@/components/PdfButton";
import { MONTHS } from "@/lib/utils";
export default async function Page({ searchParams }: { searchParams: { ano?: string } }) {
  const { sb } = await requireAdmin(); const ano = Number(searchParams.ano) || new Date().getFullYear();
  const [{ data: profs }, { data: fams }, { data: mem }] = await Promise.all([
    sb.from("profiles").select("created_at,birth_date,active").limit(100000),
    sb.from("families").select("id,name").limit(100000),
    sb.from("family_members").select("family_id,birth_date,profile_id").limit(100000),
  ]);
  const P = profs ?? []; const prior = P.filter((p) => new Date(p.created_at).getFullYear() < ano).length;
  let acc = prior; const growth = MONTHS.map((n, i) => { const v = P.filter((p) => { const d = new Date(p.created_at); return d.getFullYear() === ano && d.getMonth() === i; }).length; acc += v; return { label: n.slice(0, 3), value: v, total: acc }; });
  const bdays = MONTHS.map((n, i) => ({ label: n.slice(0, 3), value: P.filter((p) => p.birth_date && Number(p.birth_date.slice(5, 7)) === i + 1).length + (mem ?? []).filter((m) => !m.profile_id && m.birth_date && Number(m.birth_date.slice(5, 7)) === i + 1).length }));
  const cnt: Record<string, number> = {}; (mem ?? []).forEach((m) => (cnt[m.family_id] = (cnt[m.family_id] ?? 0) + 1));
  const part = (fams ?? []).map((f) => ({ label: f.name.replace(/^Família /, ""), value: cnt[f.id] ?? 0 })).sort((a, b) => b.value - a.value).slice(0, 10);
  const newYear = growth.reduce((a, g) => a + g.value, 0);
  const kpis: [string, number][] = [["Membros cadastrados", P.length], ["Membros ativos", P.filter((p) => p.active).length], ["Famílias", fams?.length ?? 0], ["Integrantes em famílias", mem?.length ?? 0], [`Novos cadastros em ${ano}`, newYear]];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Relatórios</h1>
        <div className="flex flex-wrap gap-2"><form className="flex gap-2"><input type="number" name="ano" defaultValue={ano} min={2000} max={2100} className="input !w-28" aria-label="Ano" /><button className="btn-ghost">Aplicar</button></form>
          <a className="btn-ghost" href={`/admin/export/report?ano=${ano}`}>Exportar Excel</a>
          <PdfButton file={`relatorio-${ano}.pdf`} title={`Relatório de membros — ${ano}`} sections={[{ heading: "Indicadores", head: ["Indicador", "Valor"], rows: kpis }, { heading: "Crescimento mensal", head: ["Mês", "Novos", "Total acumulado"], rows: growth.map((g) => [g.label, g.value, g.total]) }, { heading: "Aniversariantes por mês", head: ["Mês", "Quantidade"], rows: bdays.map((b) => [b.label, b.value]) }, { heading: "Participação por família (top 10)", head: ["Família", "Integrantes"], rows: part.map((p) => [p.label, p.value]) }]} /></div></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{kpis.map(([l, v]) => <div key={l} className="card p-4"><p className="font-display text-3xl">{v}</p><p className="text-xs text-ink/60">{l}</p></div>)}</div>
      <section className="card p-5"><h2 className="mb-2 text-xl">Crescimento mensal — {ano}</h2><GrowthLine data={growth} /></section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-2 text-xl">Aniversariantes por mês</h2><SimpleBars data={bdays} color="#9A9A9A" /></section>
        <section className="card p-5"><h2 className="mb-2 text-xl">Integrantes por família (top 10)</h2>{part.length ? <SimpleBars data={part} /> : <p className="py-10 text-center text-sm text-ink/60">Ainda não há famílias.</p>}</section></div>
    </div>);
}
