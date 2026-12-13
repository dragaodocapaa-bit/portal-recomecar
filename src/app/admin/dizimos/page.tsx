import Link from "next/link";
import { requireFinance } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Avatar, Empty } from "@/components/ui";
import { PdfButton } from "@/components/PdfButton";
import { TitheBars } from "@/components/Charts";
import type { ReportSection } from "@/lib/reportPdf";
import { brl } from "@/lib/utils";
import { PERIODS, compareMonths, currentMonthKey, isMonthKey, loadDataset, longLabel, memberLines, moneyInput, monthStats, monthsEndingAt, pct, pctPlain, periodLabel, shortLabel } from "@/lib/tithes";
import { saveTithe, deleteTithe } from "./actions";

const PAGE = 40;
const plain = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type SP = { mes?: string; per?: string; comp?: string; aba?: string; f?: string; q?: string; p?: string };

export default async function Page({ searchParams: sp }: { searchParams: SP }) {
  const { sb } = await requireFinance();
  const cur = currentMonthKey();
  const mes = isMonthKey(sp.mes) && sp.mes <= cur ? sp.mes : cur;
  const per = (PERIODS as readonly number[]).includes(Number(sp.per)) ? Number(sp.per) : 1;
  const comp = isMonthKey(sp.comp) && sp.comp !== mes && sp.comp <= cur ? sp.comp : null;
  const aba = sp.aba === "analise" ? "analise" : "registro";
  const f = sp.f === "sim" || sp.f === "nao" ? sp.f : "";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.p) || 1);

  const win = monthsEndingAt(mes, per);                       // meses do período escolhido
  const chartKeys = monthsEndingAt(mes, Math.max(per, 6));    // a evolução mostra pelo menos 6 meses
  const keys = Array.from(new Set([...chartKeys, ...(comp ? [comp] : [])])).sort();
  const ds = await loadDataset(sb, keys[0], keys[keys.length - 1]);

  const stats = monthStats(ds, chartKeys);
  const st = stats.find((s) => s.key === mes)!;
  const winStats = stats.filter((s) => win.includes(s.key));
  const lines = memberLines(ds, win);
  const payers = lines.filter((l) => l.months > 0);
  const nonPayers = lines.filter((l) => l.months === 0 && l.active);
  const totalWin = winStats.reduce((a, s) => a + s.total, 0);
  const activePayersWin = payers.filter((l) => l.active).length;
  const cmp = comp ? compareMonths(ds, mes, comp) : null;

  const qs = (o: Partial<Record<keyof SP, string | number | null>>) => {
    const base: Record<string, string> = { mes, per: String(per), aba, ...(comp && { comp }), ...(f && { f }), ...(q && { q }) };
    for (const [k, v] of Object.entries(o)) { if (v === null || v === "") delete base[k]; else base[k] = String(v); }
    return new URLSearchParams(base).toString();
  };

  // ---------- PDF ----------
  const sections: ReportSection[] = [];
  sections.push({
    heading: "Comparativo mês a mês", head: ["Mês", "Total (R$)", "Dizimistas", "Não dizimaram", "Adesão", "Média (R$)", "Variação"],
    rows: stats.map((s) => [shortLabel(s.key), plain(s.total), s.payers, s.missing, pctPlain(s.adherence), plain(s.avg), pct(s.delta)]),
    foot: ["Total", plain(stats.reduce((a, s) => a + s.total, 0)), "", "", "", "", ""],
  });
  if (cmp && comp) {
    const A = longLabel(mes), B = longLabel(comp);
    sections.push({ heading: `Comparativo: ${A} x ${B}`, head: ["Indicador", A, B, "Diferença"], rows: [
      ["Total arrecadado (R$)", plain(cmp.a.total), plain(cmp.b.total), `${cmp.diff >= 0 ? "+" : "-"}${plain(Math.abs(cmp.diff))} (${pct(cmp.pct)})`],
      ["Dizimistas", cmp.a.payers, cmp.b.payers, cmp.a.payers - cmp.b.payers],
      ["Não dizimaram", cmp.a.missing, cmp.b.missing, cmp.a.missing - cmp.b.missing],
      ["Adesão", pctPlain(cmp.a.adherence), pctPlain(cmp.b.adherence), `${Math.round((cmp.a.adherence - cmp.b.adherence) * 100)} p.p.`],
      ["Média por dizimista (R$)", plain(cmp.a.avg), plain(cmp.b.avg), plain(cmp.a.avg - cmp.b.avg)]] });
    const n = Math.max(cmp.onlyA.length, cmp.onlyB.length);
    if (n) sections.push({ heading: "Quem mudou entre os dois meses", head: [`Dizimaram só em ${A}`, `Dizimaram só em ${B}`], rows: Array.from({ length: n }, (_, i) => [cmp.onlyA[i] ?? "", cmp.onlyB[i] ?? ""]) });
  }
  if (per === 1) {
    sections.push({ heading: `Dizimistas de ${longLabel(mes)}`, head: ["Nome", "Valor (R$)"], rows: payers.map((l) => [l.name + (l.active ? "" : " (inativo)"), plain(l.total)]), foot: ["Total", plain(totalWin)] });
  } else if (per <= 6) {
    sections.push({ heading: `Dizimistas por mês (valores em R$)`, head: ["Nome", ...win.map(shortLabel), "Total"],
      rows: payers.map((l) => [l.name + (l.active ? "" : " (inativo)"), ...win.map((k) => (l.byMonth[k] ? plain(l.byMonth[k]) : "-")), plain(l.total)]),
      foot: ["Total", ...win.map((k) => plain(winStats.find((s) => s.key === k)?.total ?? 0)), plain(totalWin)] });
  } else {
    sections.push({ heading: "Dizimistas no período", head: ["Nome", "Meses que dizimou", "Total (R$)", "Média por mês (R$)"],
      rows: payers.map((l) => [l.name + (l.active ? "" : " (inativo)"), l.months, plain(l.total), plain(l.total / l.months)]), foot: ["Total", "", plain(totalWin), ""] });
  }
  sections.push({ heading: per === 1 ? `Membros que não dizimaram em ${longLabel(mes)}` : "Membros que não dizimaram em nenhum mês do período", head: ["Nº", "Nome"],
    rows: nonPayers.length ? nonPayers.map((l, i) => [i + 1, l.name]) : [["", "Todos os membros ativos dizimaram."]] });
  const pdfSummary: [string, string | number][] = [["Total arrecadado", brl(totalWin)], ["Dizimistas", payers.length], ["Não dizimaram", nonPayers.length], ["Adesão", pctPlain(ds.members.length ? activePayersWin / ds.members.length : 0)]];

  // ---------- lista de registro ----------
  const byMember = new Map(ds.tithes.filter((t) => t.month === mes && t.member_id).map((t) => [t.member_id as string, t]));
  let list = ds.members;
  if (q) list = list.filter((m) => norm(m.full_name).includes(norm(q)));
  if (f === "sim") list = list.filter((m) => byMember.has(m.id)); if (f === "nao") list = list.filter((m) => !byMember.has(m.id));
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); const pg = Math.min(page, pages);
  const shown = list.slice((pg - 1) * PAGE, pg * PAGE);

  const kpis: [string, string, string?][] = [
    [`Arrecadado em ${shortLabel(mes)}`, brl(st.total), st.delta === null ? "sem mês anterior para comparar" : `${pct(st.delta)} vs ${shortLabel(monthsEndingAt(mes, 2)[0])}`],
    ["Dizimistas", String(st.payers), `de ${ds.members.length} membros ativos`],
    ["Não dizimaram", String(st.missing)], ["Adesão", pctPlain(st.adherence)], ["Média por dizimista", brl(st.avg)],
    ...(per > 1 ? ([[`Total em ${per} meses`, brl(totalWin), `média de ${brl(totalWin / per)} por mês`]] as [string, string, string?][]) : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl">Dízimos</h1><p className="text-sm text-ink/60">Registro mensal por membro e comparativos. Visível só para administradores com permissão financeira.</p></div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost" href={`/admin/export/tithes?mes=${mes}&per=${per}`}>Exportar Excel</a>
          <PdfButton file={`dizimos-${mes}${per > 1 ? `-${per}-meses` : ""}.pdf`} title="Relatório de Dízimos" subtitle={periodLabel(win)} summary={pdfSummary} sections={sections} />
        </div>
      </div>

      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" method="get">
        <input type="hidden" name="aba" value={aba} />
        <div><label className="label">Mês</label><input type="month" name="mes" defaultValue={mes} max={cur} className="input" required /></div>
        <div><label className="label">Período</label><select name="per" defaultValue={String(per)} className="input">
          <option value="1">Só este mês</option><option value="3">Últimos 3 meses</option><option value="6">Últimos 6 meses</option><option value="9">Últimos 9 meses</option><option value="12">Últimos 12 meses</option></select></div>
        <div><label className="label">Comparar com o mês (opcional)</label><input type="month" name="comp" defaultValue={comp ?? ""} max={cur} className="input" /></div>
        <div className="flex items-end"><button className="btn w-full">Aplicar</button></div>
      </form>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {kpis.map(([l, v, hint]) => <div key={l} className="card p-4"><p className="break-words font-display text-xl sm:text-2xl">{v}</p><p className="text-xs text-ink/60">{l}</p>{hint && <p className="mt-1 text-[11px] text-ink/50">{hint}</p>}</div>)}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {([["registro", "Registro do mês"], ["analise", "Comparativos"]] as const).map(([k, l]) =>
          <Link key={k} href={`?${qs({ aba: k, p: null })}`} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${aba === k ? "border-pine text-pine" : "border-transparent text-ink/60 hover:text-ink"}`}>{l}</Link>)}
      </div>

      {aba === "registro" ? (
        <section className="space-y-4">
          <form className="card grid gap-3 p-4 sm:grid-cols-4" method="get">
            <input type="hidden" name="aba" value="registro" /><input type="hidden" name="mes" value={mes} /><input type="hidden" name="per" value={per} />{comp && <input type="hidden" name="comp" value={comp} />}
            <input name="q" defaultValue={q} placeholder="Buscar membro por nome" className="input sm:col-span-2" />
            <select name="f" defaultValue={f} className="input"><option value="">Todos</option><option value="sim">Dizimaram</option><option value="nao">Não dizimaram</option></select>
            <button className="btn">Filtrar</button>
          </form>
          <p className="text-sm text-ink/60">Registrando dízimos de <b>{longLabel(mes)}</b>. Digite o valor e toque em Registrar; para corrigir, altere o valor e toque em Atualizar.</p>
          {shown.length === 0 ? <Empty title="Nenhum membro encontrado" hint="Ajuste a busca ou o filtro. Só aparecem membros ativos e aprovados." /> : (
            <ul className="card divide-y divide-line">{shown.map((m) => { const row = byMember.get(m.id); return (
              <li key={m.id} className="grid gap-3 p-4 sm:flex sm:flex-wrap sm:items-center">
                <div className="flex min-w-0 items-center gap-3 sm:flex-1"><Avatar src={m.avatar_url} name={m.full_name} size={44} />
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.full_name}</p>
                    {row ? <span className="chip">Dizimou · {brl(row.amount)}</span> : <span className="chip !bg-red-50 !text-red-800">Não dizimou</span>}</div></div>
                <div className="flex w-full items-center gap-2 sm:w-auto"><ActionForm key={`${m.id}-${row?.amount ?? "novo"}`} action={saveTithe} success={row ? "Valor atualizado" : "Dízimo registrado"} className="flex flex-1 items-center gap-2 sm:flex-none">
                  <input type="hidden" name="member_id" value={m.id} /><input type="hidden" name="mes" value={mes} />
                  <input name="amount" required inputMode="decimal" placeholder="Valor (R$)" defaultValue={row ? moneyInput(row.amount) : ""} className="input min-w-0 flex-1 sm:!w-32 sm:flex-none" aria-label={`Valor do dízimo de ${m.full_name}`} />
                  <Submit className="btn shrink-0 !py-2.5">{row ? "Atualizar" : "Registrar"}</Submit>
                </ActionForm>
                {row && <ConfirmButton action={deleteTithe.bind(null, row.id)} label="Remover" message={`Remover o dízimo de ${m.full_name} em ${longLabel(mes)}?`} success="Registro removido" className="btn-danger shrink-0" />}</div>
              </li>); })}</ul>)}
          {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm">{pg > 1 && <Link className="btn-ghost" href={`?${qs({ p: pg - 1 })}`}>Anterior</Link>}<span>Página {pg} de {pages}</span>{pg < pages && <Link className="btn-ghost" href={`?${qs({ p: pg + 1 })}`}>Próxima</Link>}</div>}
        </section>
      ) : (
        <div className="space-y-6">
          <section className="card p-5"><h2 className="mb-2 text-xl">Evolução do que foi arrecadado</h2><TitheBars data={stats.map((s) => ({ label: s.label, value: s.total, payers: s.payers }))} /></section>

          <section className="card p-4 sm:p-5"><h2 className="mb-3 text-xl">Comparativo mês a mês</h2>
            <ul className="space-y-2 md:hidden">{[...stats].reverse().map((s) => (
              <li key={s.key} className={`rounded-xl border p-3 ${s.key === mes ? "border-pine/40 bg-pine-soft" : "border-line"}`}>
                <div className="flex items-baseline justify-between gap-2"><p className="font-semibold">{longLabel(s.key)}</p><p className="font-display text-lg">{brl(s.total)}</p></div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-ink/70">
                  <div className="flex justify-between"><dt>Dizimistas</dt><dd className="font-semibold text-ink">{s.payers}</dd></div><div className="flex justify-between"><dt>Não dizimaram</dt><dd className="font-semibold text-ink">{s.missing}</dd></div>
                  <div className="flex justify-between"><dt>Adesão</dt><dd className="font-semibold text-ink">{pctPlain(s.adherence)}</dd></div><div className="flex justify-between"><dt>Média</dt><dd className="font-semibold text-ink">{brl(s.avg)}</dd></div>
                  <div className="col-span-2 flex justify-between"><dt>Variação vs mês anterior</dt><dd className={`font-semibold ${s.delta === null ? "text-ink/40" : s.delta < 0 ? "text-red-700" : "text-pine"}`}>{pct(s.delta)}</dd></div></dl></li>))}</ul>
            <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs uppercase text-ink/60"><th className="py-2 pr-3">Mês</th><th className="pr-3 text-right">Arrecadado</th><th className="pr-3 text-right">Dizimistas</th><th className="pr-3 text-right">Não dizimaram</th><th className="pr-3 text-right">Adesão</th><th className="pr-3 text-right">Média</th><th className="text-right">Variação</th></tr></thead>
              <tbody>{[...stats].reverse().map((s) => <tr key={s.key} className={`border-b border-line/60 ${s.key === mes ? "bg-pine-soft font-semibold" : ""}`}><td className="py-2 pr-3">{longLabel(s.key)}</td><td className="pr-3 text-right">{brl(s.total)}</td><td className="pr-3 text-right">{s.payers}</td><td className="pr-3 text-right">{s.missing}</td><td className="pr-3 text-right">{pctPlain(s.adherence)}</td><td className="pr-3 text-right">{brl(s.avg)}</td>
                <td className={`text-right ${s.delta === null ? "text-ink/40" : s.delta < 0 ? "text-red-700" : "text-pine"}`}>{pct(s.delta)}</td></tr>)}</tbody></table></div>
            
            <p className="mt-2 text-xs text-ink/50">Variação = comparação com o mês anterior. “Não dizimaram” considera os membros ativos de hoje.</p></section>

          {cmp && comp ? (
            <section className="card p-5"><h2 className="mb-3 text-xl">{longLabel(mes)} × {longLabel(comp)}</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-mist p-4"><p className="text-xs text-ink/60">Diferença no arrecadado</p><p className={`font-display text-2xl ${cmp.diff < 0 ? "text-red-700" : "text-pine"}`}>{cmp.diff >= 0 ? "+" : "−"} {brl(Math.abs(cmp.diff))}</p><p className="text-xs text-ink/50">{pct(cmp.pct)}</p></div>
                <div className="rounded-xl bg-mist p-4"><p className="text-xs text-ink/60">Dizimistas</p><p className="font-display text-2xl">{cmp.a.payers} <span className="text-base text-ink/50">× {cmp.b.payers}</span></p></div>
                <div className="rounded-xl bg-mist p-4"><p className="text-xs text-ink/60">Adesão</p><p className="font-display text-2xl">{pctPlain(cmp.a.adherence)} <span className="text-base text-ink/50">× {pctPlain(cmp.b.adherence)}</span></p></div></div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div><p className="mb-1 text-sm font-semibold">Dizimaram só em {longLabel(mes)} ({cmp.onlyA.length})</p>{cmp.onlyA.length ? <p className="text-sm text-ink/70">{cmp.onlyA.join(", ")}</p> : <p className="text-sm text-ink/50">Ninguém.</p>}</div>
                <div><p className="mb-1 text-sm font-semibold">Dizimaram só em {longLabel(comp)} ({cmp.onlyB.length})</p>{cmp.onlyB.length ? <p className="text-sm text-ink/70">{cmp.onlyB.join(", ")}</p> : <p className="text-sm text-ink/50">Ninguém.</p>}</div></div></section>
          ) : <p className="rounded-xl bg-mist px-4 py-3 text-sm text-ink/70">Para comparar dois meses, escolha o segundo mês em <b>Comparar com o mês</b> lá em cima e toque em Aplicar.</p>}

          <section className="card overflow-x-auto p-5"><h2 className="mb-1 text-xl">Dizimistas {per > 1 ? `por mês (${per} meses)` : `de ${longLabel(mes)}`}</h2>{per > 1 && <p className="mb-3 text-xs text-ink/50 md:hidden">Deslize a tabela para o lado para ver todos os meses.</p>}
            {payers.length === 0 ? <p className="py-6 text-center text-sm text-ink/60">Nenhum dízimo registrado no período.</p> : (
              <table className="w-full text-sm" style={{ minWidth: 220 + win.length * 90 }}><thead><tr className="border-b border-line text-left text-xs uppercase text-ink/60"><th className="sticky left-0 bg-white py-2 pr-3">Nome</th>{win.map((k) => <th key={k} className="pr-3 text-right">{shortLabel(k)}</th>)}{per > 1 && <th className="text-right">Total</th>}</tr></thead>
                <tbody>{payers.map((l) => <tr key={l.id ?? l.name} className="border-b border-line/60"><td className="sticky left-0 bg-white py-2 pr-3 font-medium">{l.name}{!l.active && <span className="ml-1 text-xs text-ink/50">(inativo)</span>}</td>{win.map((k) => <td key={k} className="pr-3 text-right">{l.byMonth[k] ? brl(l.byMonth[k]) : <span className="text-ink/30">-</span>}</td>)}{per > 1 && <td className="text-right font-semibold">{brl(l.total)}</td>}</tr>)}</tbody>
                <tfoot><tr className="font-semibold"><td className="sticky left-0 bg-white pt-3">Total</td>{win.map((k) => <td key={k} className="pt-3 pr-3 text-right">{brl(winStats.find((s) => s.key === k)?.total ?? 0)}</td>)}{per > 1 && <td className="pt-3 text-right">{brl(totalWin)}</td>}</tr></tfoot></table>)}</section>

          <section className="card p-5"><h2 className="mb-1 text-xl">{per === 1 ? `Não dizimaram em ${longLabel(mes)}` : "Não dizimaram em nenhum mês do período"} <span className="text-base text-ink/50">({nonPayers.length})</span></h2>
            {nonPayers.length === 0 ? <p className="text-sm text-ink/60">Todos os membros ativos dizimaram.</p> : <div className="mt-2 flex flex-wrap gap-2">{nonPayers.map((l) => <span key={l.id} className="chip !bg-mist !text-ink">{l.name}</span>)}</div>}</section>
        </div>
      )}
    </div>);
}
