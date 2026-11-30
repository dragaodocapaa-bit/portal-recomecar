import { ActionForm, Submit, ConfirmButton, Avatar } from "@/components/ui";
import { updateFamily, updateFamilyMember, removeFamilyMember, changeGuardian, decideJoinRequest, regenerateJoinCode } from "@/app/actions";
import { fmtDate } from "@/lib/utils";
import { AddMemberForm } from "@/components/AddMemberForm";
const REL = ["Pai", "Mãe", "Filho", "Filha", "Cônjuge", "Outro"];
export function FamilyManager({ family, members, guardian, isAdmin, requests, showCode }: { family: any; members: any[]; guardian: any; isAdmin?: boolean; requests?: any[]; showCode?: boolean }) {
  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <Avatar src={guardian?.avatar_url} name={guardian?.full_name ?? family.name} size={72} />
        <div className="flex-1"><h2 className="text-2xl">{family.name}</h2><p className="text-sm text-ink/60">Responsável: {guardian?.full_name} · {members.length} integrante{members.length === 1 ? "" : "s"}</p>
          </div>
      </section>
      {showCode && (
        <>
          {(requests ?? []).length > 0 && (
            <section className="card border-dawn p-5">
              <h3 className="mb-1 text-lg">Pedidos para entrar na família</h3>
              <p className="mb-3 text-sm text-ink/60">Só aprove quem você conhece. Ao aprovar, a pessoa passa a ver os integrantes e dados da família.</p>
              <ul className="divide-y divide-line">{requests!.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{r.requester_name}</p>
                    <p className="text-sm text-ink/60">{r.requester_email_masked} · como {r.relationship}{r.source === "email" ? " · convidado pelo e-mail cadastrado" : ""} · {fmtDate(r.created_at)}</p>
                    {!r.requester_confirmed && <p className="text-sm text-ink/60">Aguardando a própria pessoa confirmar o convite.</p>}</div>
                  {r.requester_confirmed && <ConfirmButton className="btn !py-2" action={decideJoinRequest.bind(null, r.id, true)} label="Aprovar" message={`Aprovar a entrada de ${r.requester_name} na família?`} success="Pessoa adicionada à família" />}
                  <ConfirmButton className="btn-danger" action={decideJoinRequest.bind(null, r.id, false)} label="Recusar" message={`Recusar o pedido de ${r.requester_name}?`} success="Pedido recusado" />
                </li>))}</ul>
            </section>)}
          <section className="card p-5">
            <h3 className="mb-1 text-lg">Código da família</h3>
            <p className="mb-3 text-sm text-ink/60">Quem já tem conta aprovada pode usar este código em Família &gt; Entrar em uma família. Você decide se aceita cada pedido. Não publique o código em grupos abertos.</p>
            <p className="font-display text-3xl tracking-widest">{String(family.join_code).slice(0, 5)}-{String(family.join_code).slice(5)}</p>
            <div className="mt-3"><ConfirmButton className="btn-ghost" action={regenerateJoinCode.bind(null, family.id)} label="Gerar novo código" message="Gerar um novo código? O código atual deixa de funcionar." success="Novo código gerado" /></div>
          </section>
        </>)}
      <section className="card p-5">
        <h3 className="mb-3 text-lg">Dados da família</h3>
        <ActionForm action={updateFamily} success="Família atualizada" className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="id" value={family.id} />
          <div><label className="label">Nome da família</label><input name="name" required defaultValue={family.name} className="input" /></div>
          <div><label className="label">Telefone</label><input name="phone" defaultValue={family.phone ?? ""} className="input" /></div>
          <div><label className="label">Endereço</label><input name="address" defaultValue={family.address ?? ""} className="input" /></div>
          <div className="sm:col-span-3"><Submit>Salvar dados</Submit></div>
        </ActionForm>
      </section>
      <section className="space-y-3">
        <h3 className="text-lg">Integrantes</h3>
        {members.map((m) => (
          <details key={m.id} className="card group p-4">
            <summary className="flex cursor-pointer list-none items-center gap-3">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.full_name}</p><p className="text-sm text-ink/60">{m.relationship}{m.birth_date ? ` · ${fmtDate(m.birth_date + "T12:00:00-03:00", { day: "2-digit", month: "long", year: "numeric" })}` : ""}{m.is_child ? " · criança" : ""}{m.profile_id ? " · conta vinculada" : ""}</p></div>
              <span className="text-sm font-semibold text-pine">Editar</span>
            </summary>
            <ActionForm action={updateFamilyMember} success="Integrante atualizado" className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={m.id} />
              <input name="full_name" required defaultValue={m.full_name} className="input" aria-label="Nome" />
              {m.relationship === "Responsável" ? <input readOnly name="relationship" value="Responsável" className="input bg-mist" /> : <select name="relationship" defaultValue={m.relationship} className="input">{REL.map((r) => <option key={r}>{r}</option>)}</select>}
              <input type="date" name="birth_date" defaultValue={m.birth_date ?? ""} className="input" aria-label="Nascimento" />
              <input name="phone" defaultValue={m.phone ?? ""} placeholder="Telefone" className="input" />
              <input type="email" name="email" defaultValue={m.email ?? ""} placeholder="E-mail" className="input" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_birthday" defaultChecked={m.show_birthday} className="h-4 w-4 accent-[#262626]" />Mostrar aniversário no portal</label>
              <div className="flex flex-wrap gap-2 sm:col-span-2"><Submit>Salvar</Submit>
                {m.relationship !== "Responsável" && <ConfirmButton action={removeFamilyMember.bind(null, m.id)} label="Remover" message={`Remover ${m.full_name} da família?`} />}</div>
            </ActionForm>
            {isAdmin && m.profile_id && m.relationship !== "Responsável" && (
              <ActionForm action={changeGuardian} success="Responsável alterado" className="mt-3 border-t border-line pt-3"><input type="hidden" name="family_id" value={family.id} /><input type="hidden" name="member_id" value={m.id} /><Submit className="btn-ghost">Tornar responsável da família</Submit></ActionForm>)}
          </details>))}
      </section>
      <section className="card p-5">
        <h3 className="mb-3 text-lg">Adicionar integrante</h3>
        <AddMemberForm familyId={family.id} />
      </section>
    </div>
  );
}
