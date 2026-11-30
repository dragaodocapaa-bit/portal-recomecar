import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, Avatar } from "@/components/ui";
import { adminUpdateMember, linkMemberToFamily } from "@/app/actions";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requireAdmin();
  const [{ data: m }, { data: fams }, { data: links }] = await Promise.all([sb.from("profiles").select("*").eq("id", params.id).maybeSingle(), sb.from("families").select("id,name").order("name"), sb.from("family_members").select("family_id,relationship,families(name)").eq("profile_id", params.id)]);
  if (!m) notFound();
  return (
    <div className="space-y-5"><Link href="/admin/membros" className="text-sm font-semibold text-pine">Voltar aos membros</Link>
      <div className="flex items-center gap-4"><Avatar src={m.avatar_url} name={m.full_name} size={64} /><div><h1 className="text-3xl">{m.full_name}</h1><p className="text-sm text-ink/60">{m.email}</p></div></div>
      <section className="card p-5"><ActionForm action={adminUpdateMember} success="Cadastro atualizado" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={m.id} />
        <div className="sm:col-span-2"><label className="label">Nome completo</label><input name="full_name" required minLength={3} defaultValue={m.full_name} className="input" /></div>
        <div><label className="label">Telefone</label><input name="phone" defaultValue={m.phone ?? ""} className="input" /></div><div><label className="label">Nascimento</label><input type="date" name="birth_date" defaultValue={m.birth_date ?? ""} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Endereço</label><input name="address" defaultValue={m.address ?? ""} className="input" /></div>
        <div><label className="label">CEP</label><input name="cep" defaultValue={m.cep ?? ""} className="input" /></div><div className="grid grid-cols-[1fr_5rem] gap-3"><div><label className="label">Cidade</label><input name="city" defaultValue={m.city ?? ""} className="input" /></div><div><label className="label">UF</label><input name="state" maxLength={2} defaultValue={m.state ?? ""} className="input" /></div></div>
        <div className="sm:col-span-2"><Submit>Salvar</Submit></div></ActionForm></section>
      <section className="card p-5"><h2 className="mb-2 text-xl">Famílias</h2>
        {(links ?? []).map((l: any) => <p key={l.family_id} className="text-sm"><Link className="font-semibold text-pine" href={`/admin/familias/${l.family_id}`}>{l.families?.name}</Link> · {l.relationship}</p>)}
        {(links ?? []).length === 0 && <p className="mb-3 text-sm text-ink/60">Sem família vinculada.</p>}
        <ActionForm action={linkMemberToFamily} success="Vinculado à família" className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="profile_id" value={m.id} />
          <select name="family_id" required className="input !w-auto"><option value="">Escolha a família</option>{(fams ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <select name="relationship" className="input !w-auto">{["Pai", "Mãe", "Filho", "Filha", "Cônjuge", "Outro"].map((r) => <option key={r}>{r}</option>)}</select><Submit>Vincular</Submit></ActionForm></section>
    </div>);
}
