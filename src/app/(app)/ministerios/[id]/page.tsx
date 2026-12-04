import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Avatar, Empty } from "@/components/ui";
import { MinistryComposer } from "@/components/MinistryComposer";
import { MinistryPostCard, type MinistryPost } from "@/components/MinistryPostCard";

export default async function Page({ params }: { params: { id: string } }) {
  const { sb, user, isAdmin } = await requireUser();
  const { data: m } = await sb.from("ministries").select("id,name,description").eq("id", params.id).maybeSingle(); if (!m) notFound();
  const [{ data: feed }, { data: people }, { data: me }] = await Promise.all([
    sb.rpc("ministry_feed", { p_ministry: m.id }), sb.rpc("ministry_people", { p_ministry: m.id }),
    sb.from("ministry_members").select("role").eq("ministry_id", m.id).eq("profile_id", user.id).maybeSingle(),
  ]);
  const posts = (feed ?? []) as MinistryPost[]; const crew = (people ?? []) as { id: string; name: string; avatar: string | null; role: string }[];
  const canManage = isAdmin || me?.role === "lider"; const isMember = !!me;
  return (
    <div className="space-y-5">
      <Link href="/ministerios" className="inline-flex items-center gap-1 text-sm font-semibold text-pine"><ArrowLeft size={15} />Ministérios</Link>
      <div><h1 className="text-3xl">{m.name}</h1>{m.description && <p className="text-sm text-ink/60">{m.description}</p>}
        <p className="mt-2 flex flex-wrap gap-2">{me?.role === "lider" && <span className="chip">Você é líder</span>}<span className="chip">Conteúdo visível só para este grupo</span></p></div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {canManage && <MinistryComposer ministryId={m.id} />}
          {posts.length === 0 ? <Empty title="Nada publicado ainda" hint={canManage ? "Publique um aviso, marque uma reunião ou crie uma enquete para o grupo." : "Os avisos, reuniões e enquetes do grupo aparecem aqui."} /> :
            posts.map((p) => <MinistryPostCard key={p.id} post={p} ministryId={m.id} ministryName={m.name} canManage={canManage} isMember={isMember} memberCount={crew.length} />)}
        </div>
        <aside className="card h-fit p-5"><h2 className="mb-3 text-xl">Participantes <span className="text-sm text-ink/50">({crew.length})</span></h2>
          <ul className="space-y-2.5">{crew.map((c) => <li key={c.id} className="flex items-center gap-3"><Avatar src={c.avatar} name={c.name} size={36} /><span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>{c.role === "lider" && <span className="chip">Líder</span>}</li>)}</ul></aside>
      </div>
    </div>);
}
