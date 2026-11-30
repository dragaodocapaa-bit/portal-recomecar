import { requireUser } from "@/lib/auth";
import { FamilyManager } from "@/components/FamilyManager";
import { ActionForm, Submit, Empty, Avatar, ConfirmButton } from "@/components/ui";
import { createFamily, requestJoinFamily, cancelJoinRequest, respondJoinInvite } from "@/app/actions";
import { fmtDate } from "@/lib/utils";
export default async function Page() {
  const { sb, user, profile, guardianFamily } = await requireUser();
  if (guardianFamily) {
    const [{ data: family }, { data: members }, { data: requests }] = await Promise.all([sb.from("families").select("*").eq("id", guardianFamily.id).single(), sb.from("family_members").select("*").eq("family_id", guardianFamily.id).order("created_at"), sb.from("family_join_requests").select("*").eq("family_id", guardianFamily.id).eq("status", "pendente").order("created_at")]);
    return <div className="space-y-5"><h1 className="text-3xl">Minha família</h1><FamilyManager family={family} members={members ?? []} guardian={profile} requests={requests ?? []} showCode /></div>;
  }
  // integrante vinculado a uma família (somente leitura)
  const { data: link } = await sb.from("family_members").select("family_id").eq("profile_id", user.id).maybeSingle();
  if (link) {
    const [{ data: family }, { data: members }] = await Promise.all([sb.from("families").select("*").eq("id", link.family_id).single(), sb.from("family_members").select("*").eq("family_id", link.family_id).order("created_at")]);
    const { data: g } = await sb.from("profiles").select("full_name,avatar_url").eq("id", family!.guardian_id).maybeSingle();
    return (
      <div className="space-y-5"><h1 className="text-3xl">Minha família</h1>
        <div className="card flex items-center gap-4 p-5"><Avatar src={g?.avatar_url} name={g?.full_name ?? family!.name} size={64} /><div><h2 className="text-2xl">{family!.name}</h2><p className="text-sm text-ink/60">Responsável: {g?.full_name}. Apenas o responsável edita os dados da família.</p></div></div>
        <ul className="card divide-y divide-line px-4">{(members ?? []).map((m) => <li key={m.id} className="py-3"><p className="font-semibold">{m.full_name}</p><p className="text-sm text-ink/60">{m.relationship}{m.birth_date ? ` · ${fmtDate(m.birth_date + "T12:00:00-03:00", { day: "2-digit", month: "long" })}` : ""}</p></li>)}</ul>
      </div>);
  }
  const { data: mine } = await sb.from("family_join_requests").select("*").eq("requester_id", user.id).eq("status", "pendente").order("created_at");
  const REL = ["Pai", "Mãe", "Filho", "Filha", "Cônjuge", "Outro"];
  return (
    <div className="space-y-5"><h1 className="text-3xl">Minha família</h1>
      {(mine ?? []).length > 0 && (
        <div className="card space-y-3 p-5"><h2 className="text-lg">Seus pedidos</h2>
          {mine!.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-line pt-3 first:border-0 first:pt-0">
              <p className="min-w-0 flex-1 text-sm">{r.source === "email" && !r.requester_confirmed ? <>Você foi indicado(a) na família <b>{r.family_name}</b>. É você mesmo(a)?</> : <>Aguardando o responsável da família <b>{r.family_name}</b> aprovar.</>}</p>
              {r.source === "email" && !r.requester_confirmed && <ConfirmButton className="btn !py-2" action={respondJoinInvite.bind(null, r.id, true)} label="Confirmar" message={`Confirmar que você quer entrar na família ${r.family_name}? O responsável ainda precisará aprovar.`} success="Convite confirmado" />}
              <ConfirmButton className="btn-ghost" action={r.source === "email" && !r.requester_confirmed ? respondJoinInvite.bind(null, r.id, false) : cancelJoinRequest.bind(null, r.id)} label={r.source === "email" && !r.requester_confirmed ? "Não sou eu" : "Cancelar pedido"} message="Cancelar este pedido?" success="Pedido cancelado" />
            </div>))}
        </div>)}
      <div className="card p-5"><h2 className="mb-1 text-lg">Entrar em uma família</h2><p className="mb-3 text-sm text-ink/60">Peça o código ao responsável da família. Ele receberá o seu pedido e decidirá se aceita.</p>
        <ActionForm action={requestJoinFamily} success="Pedido enviado ao responsável" resetOnSuccess className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Código da família</label><input name="code" required minLength={6} maxLength={14} autoComplete="off" className="input uppercase tracking-widest" /></div>
          <div><label className="label">Seu parentesco</label><select name="relationship" defaultValue="Outro" className="input">{REL.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div className="flex items-end"><Submit>Enviar pedido</Submit></div></ActionForm></div>
      <Empty title="Você ainda não tem família cadastrada" hint="Cadastre sua família para adicionar cônjuge, filhos e outros integrantes." />
      <div className="card p-5"><ActionForm action={createFamily} success="Família criada" className="grid gap-3 sm:grid-cols-3">
        <div><label className="label">Nome da família</label><input name="name" required defaultValue={`Família ${profile.full_name.split(" ").slice(-1)[0]}`} className="input" /></div>
        <div><label className="label">Telefone</label><input name="phone" defaultValue={profile.phone ?? ""} className="input" /></div>
        <div><label className="label">Endereço</label><input name="address" defaultValue={profile.address ?? ""} className="input" /></div>
        <div className="sm:col-span-3"><Submit>Cadastrar minha família</Submit></div></ActionForm></div>
    </div>);
}
