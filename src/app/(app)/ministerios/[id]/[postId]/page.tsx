import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { MinistryPostCard, type MinistryPost } from "@/components/MinistryPostCard";

// Link direto para UMA publicação do ministério (aviso, reunião ou enquete): é o endereço que o líder compartilha.
export default async function Page({ params }: { params: { id: string; postId: string } }) {
  const { sb, user, isAdmin } = await requireUser();
  const { data: m } = await sb.from("ministries").select("id,name").eq("id", params.id).maybeSingle();
  if (!m) return (
    <div className="mx-auto max-w-md"><div className="card flex flex-col items-center gap-3 p-8 text-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-pine-soft text-pine"><Lock size={22} /></span>
      <h1 className="text-2xl">Conteúdo só para o grupo</h1><p className="text-sm text-ink/70">Esta publicação é restrita aos participantes do ministério. Se você deveria ter acesso, fale com a liderança para te incluir.</p>
      <Link href="/dashboard" className="btn">Ir para o início</Link></div></div>);
  const [{ data: feed }, { data: people }, { data: me }] = await Promise.all([
    sb.rpc("ministry_feed", { p_ministry: m.id }), sb.rpc("ministry_people", { p_ministry: m.id }),
    sb.from("ministry_members").select("role").eq("ministry_id", m.id).eq("profile_id", user.id).maybeSingle(),
  ]);
  const post = ((feed ?? []) as MinistryPost[]).find((p) => p.id === params.postId);
  const canManage = isAdmin || me?.role === "lider";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={`/ministerios/${m.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-pine"><ArrowLeft size={15} />{m.name}</Link>
      {post ? <MinistryPostCard post={post} ministryId={m.id} ministryName={m.name} canManage={canManage} isMember={!!me} memberCount={((people ?? []) as unknown[]).length} single />
        : <div className="card p-8 text-center"><h1 className="text-2xl">Publicação não encontrada</h1><p className="mt-1 text-sm text-ink/70">Ela pode ter sido excluída.</p></div>}
    </div>);
}
