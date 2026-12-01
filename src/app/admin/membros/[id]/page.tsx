import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, Avatar, ChildBadge } from "@/components/ui";
import { adminUpdateMember } from "@/app/actions";
import { isChildProfile } from "@/lib/utils";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requireAdmin();
  const { data: m } = await sb.from("profiles").select("*").eq("id", params.id).maybeSingle();
  if (!m) notFound();
  return (
    <div className="space-y-5"><Link href="/admin/membros" className="text-sm font-semibold text-pine">Voltar aos membros</Link>
      <div className="flex items-center gap-4"><Avatar src={m.avatar_url} name={m.full_name} size={64} /><div><h1 className="text-3xl">{isChildProfile(m) && <ChildBadge />}{m.full_name}</h1><p className="text-sm text-ink/60">{m.guardian_email ? `Criança · e-mail do responsável: ${m.guardian_email} · login: ${m.email}` : m.email}</p></div></div>
      <section className="card p-5"><ActionForm action={adminUpdateMember} success="Cadastro atualizado" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={m.id} />
        <div className="sm:col-span-2"><label className="label">Nome completo</label><input name="full_name" required minLength={3} defaultValue={m.full_name} className="input" /></div>
        <div><label className="label">Telefone</label><input name="phone" defaultValue={m.phone ?? ""} className="input" /></div><div><label className="label">Nascimento</label><input type="date" name="birth_date" defaultValue={m.birth_date ?? ""} className="input" /></div>
        <div><label className="label">Sexo</label><select name="gender" defaultValue={m.gender ?? ""} className="input"><option value="">Não informado</option><option value="M">Masculino</option><option value="F">Feminino</option></select></div>
        <div className="sm:col-span-2"><label className="label">Endereço</label><input name="address" defaultValue={m.address ?? ""} className="input" /></div>
        <div><label className="label">CEP</label><input name="cep" defaultValue={m.cep ?? ""} className="input" /></div><div className="grid grid-cols-[1fr_5rem] gap-3"><div><label className="label">Cidade</label><input name="city" defaultValue={m.city ?? ""} className="input" /></div><div><label className="label">UF</label><input name="state" maxLength={2} defaultValue={m.state ?? ""} className="input" /></div></div>
        <div className="sm:col-span-2"><Submit>Salvar</Submit></div></ActionForm></section>
    </div>);
}
