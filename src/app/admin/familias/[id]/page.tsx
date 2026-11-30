import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { FamilyManager } from "@/components/FamilyManager";
import { ConfirmButton } from "@/components/ui";
import { deleteFamily } from "@/app/actions";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requireAdmin();
  const { data: f } = await sb.from("families").select("*").eq("id", params.id).maybeSingle(); if (!f) notFound();
  const [{ data: members }, { data: g }] = await Promise.all([sb.from("family_members").select("*").eq("family_id", f.id).order("created_at"), sb.from("profiles").select("full_name,avatar_url").eq("id", f.guardian_id).maybeSingle()]);
  return (
    <div className="space-y-5"><Link href="/admin/familias" className="text-sm font-semibold text-pine">Voltar às famílias</Link>
      <FamilyManager family={f} members={members ?? []} guardian={g} isAdmin />
      <ConfirmButton action={deleteFamily.bind(null, f.id)} label="Excluir família" message={`Excluir a família ${f.name} e todos os seus integrantes cadastrados? As contas dos membros continuam existindo.`} success="Família excluída" /></div>);
}
