import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Empty } from "@/components/ui";

export default async function Page() {
  const { sb, isAdmin } = await requireUser();
  const { data } = await sb.from("ministries").select("id,name,description,ministry_members(count)").order("name");
  const list = (data ?? []) as { id: string; name: string; description: string | null; ministry_members: { count: number }[] }[];
  return (
    <div className="space-y-5"><div><h1 className="text-3xl">Ministérios</h1><p className="text-sm text-ink/60">{isAdmin ? "Todos os ministérios da igreja." : "Os grupos de que você participa. O que é publicado aqui só os participantes veem."}</p></div>
      {list.length === 0 ? <Empty title="Você ainda não está em nenhum ministério" hint="Quando a administração incluir você em um grupo, ele aparece aqui." /> :
        <ul className="grid gap-3 sm:grid-cols-2">{list.map((m) => (
          <li key={m.id}><Link href={`/ministerios/${m.id}`} className="card flex h-full items-start gap-3 p-5 transition hover:border-ink/40">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pine-soft text-pine-dark"><HeartHandshake size={22} /></span>
            <span className="min-w-0"><span className="block font-display text-xl">{m.name}</span>
              {m.description && <span className="block text-sm text-ink/60">{m.description}</span>}
              <span className="mt-1 block text-xs text-ink/60">{m.ministry_members?.[0]?.count ?? 0} participantes</span></span></Link></li>))}</ul>}
    </div>);
}
