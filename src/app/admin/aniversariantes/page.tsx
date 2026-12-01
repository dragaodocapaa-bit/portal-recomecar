import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Avatar, Empty, ChildBadge } from "@/components/ui";
import { MONTHS, nowBrt, isChildProfile } from "@/lib/utils";
export default async function Page({ searchParams }: { searchParams: { mes?: string } }) {
  const { sb } = await requireAdmin(); const m = Math.min(12, Math.max(1, Number(searchParams.mes) || nowBrt().m));
  const { data } = await sb.from("profiles").select("full_name,avatar_url,birth_date,show_birthday,phone,guardian_email").eq("active", true).not("birth_date", "is", null);
  const all = [...(data ?? []).map((p) => ({ name: p.full_name, avatar: p.avatar_url, bd: p.birth_date as string, shown: p.show_birthday, phone: p.phone, fam: "", kid: isChildProfile(p) }))]
    .filter((x) => Number(x.bd.slice(5, 7)) === m).sort((a, b) => Number(a.bd.slice(8)) - Number(b.bd.slice(8)));
  return (
    <div className="space-y-5"><h1 className="text-3xl">Aniversariantes</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">{MONTHS.map((n, i) => <Link key={n} href={`?mes=${i + 1}`} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${i + 1 === m ? "border-pine bg-pine text-white" : "border-line bg-white"}`}>{n.slice(0, 3)}</Link>)}</div>
      {all.length === 0 ? <Empty title="Sem aniversariantes" hint="Nenhum aniversário neste mês." /> :
        <ul className="card divide-y divide-line px-4">{all.map((x, i) => <li key={i} className="flex items-center gap-3 py-3"><Avatar src={x.avatar} name={x.name} size={44} /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{x.kid && <ChildBadge />}{x.name}</p><p className="text-sm text-ink/60">{x.fam}{x.phone ? ` ${x.fam ? "· " : ""}${x.phone}` : ""}</p></div>{!x.shown && <span className="chip !bg-line !text-ink/60">Oculto aos membros</span>}<span className="chip">Dia {Number(x.bd.slice(8))}</span></li>)}</ul>}
    </div>);
}
