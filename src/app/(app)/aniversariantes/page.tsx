import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Avatar, Empty } from "@/components/ui";
import { MONTHS, nowBrt } from "@/lib/utils";
export default async function Page({ searchParams }: { searchParams: { mes?: string; agrupar?: string } }) {
  const { sb } = await requireUser(); const cur = nowBrt();
  const m = Math.min(12, Math.max(1, Number(searchParams.mes) || cur.m));
  const { data } = await sb.rpc("birthdays", { p_month: m }); const list = (data ?? []) as any[];
  const byFam = searchParams.agrupar === "familia";
  const groups: Record<string, any[]> = {};
  if (byFam) list.forEach((b) => (groups[b.family_name ?? "Sem família"] ||= []).push(b));
  const Row = ({ b }: { b: any }) => (
    <li className="flex items-center gap-3 py-3"><Avatar src={b.avatar_url} name={b.name} size={44} />
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{b.name}</p>{!byFam && b.family_name && <p className="text-xs text-ink/60">{b.family_name}</p>}</div>
      <span className={`chip ${b.month === cur.m && b.day === cur.d ? "!bg-dawn !text-ink" : ""}`}>{b.month === cur.m && b.day === cur.d ? "Hoje!" : `Dia ${b.day}`}</span></li>);
  return (
    <div className="space-y-5">
      <div><h1 className="text-3xl">Aniversariantes</h1><p className="text-ink/60">Mostramos apenas quem permitiu exibir o aniversário.</p></div>
      <div className="flex gap-2 overflow-x-auto pb-1">{MONTHS.map((n, i) => <Link key={n} href={`/aniversariantes?mes=${i + 1}${byFam ? "&agrupar=familia" : ""}`} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${i + 1 === m ? "border-pine bg-pine text-white" : "border-line bg-white"}`}>{n.slice(0, 3)}</Link>)}</div>
      <div className="flex items-center justify-between"><h2 className="text-xl">{MONTHS[m - 1]}</h2>
        <Link className="text-sm font-semibold text-pine" href={`/aniversariantes?mes=${m}${byFam ? "" : "&agrupar=familia"}`}>{byFam ? "Ordenar por data" : "Agrupar por família"}</Link></div>
      {list.length === 0 ? <Empty title="Nenhum aniversariante" hint="Não há aniversários neste mês." /> :
        byFam ? <div className="space-y-4">{Object.entries(groups).map(([f, l]) => <div key={f} className="card p-4"><h3 className="text-lg">{f}</h3><ul className="divide-y divide-line">{l.map((b, i) => <Row key={i} b={b} />)}</ul></div>)}</div>
        : <ul className="card divide-y divide-line px-4">{list.map((b, i) => <Row key={i} b={b} />)}</ul>}
    </div>
  );
}
