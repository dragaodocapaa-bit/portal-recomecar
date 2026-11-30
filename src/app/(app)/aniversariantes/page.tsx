import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Avatar, Empty } from "@/components/ui";
import { MONTHS, nowBrt } from "@/lib/utils";
export default async function Page({ searchParams }: { searchParams: { mes?: string } }) {
  const { sb } = await requireUser(); const cur = nowBrt();
  const m = Math.min(12, Math.max(1, Number(searchParams.mes) || cur.m));
  const { data } = await sb.rpc("birthdays", { p_month: m }); const list = (data ?? []) as any[];
  const Row = ({ b }: { b: any }) => (
    <li className="flex items-center gap-3 py-3"><Avatar src={b.avatar_url} name={b.name} size={44} />
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{b.name}</p></div>
      <span className={`chip ${b.month === cur.m && b.day === cur.d ? "!bg-dawn !text-ink" : ""}`}>{b.month === cur.m && b.day === cur.d ? "Hoje!" : `Dia ${b.day}`}</span></li>);
  return (
    <div className="space-y-5">
      <div><h1 className="text-3xl">Aniversariantes</h1><p className="text-ink/60">Mostramos apenas quem permitiu exibir o aniversário.</p></div>
      <div className="flex gap-2 overflow-x-auto pb-1">{MONTHS.map((n, i) => <Link key={n} href={`/aniversariantes?mes=${i + 1}`} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${i + 1 === m ? "border-pine bg-pine text-white" : "border-line bg-white"}`}>{n.slice(0, 3)}</Link>)}</div>
      <div className="flex items-center justify-between"><h2 className="text-xl">{MONTHS[m - 1]}</h2></div>
      {list.length === 0 ? <Empty title="Nenhum aniversariante" hint="Não há aniversários neste mês." /> :
        <ul className="card divide-y divide-line px-4">{list.map((b, i) => <Row key={i} b={b} />)}</ul>}
    </div>
  );
}
