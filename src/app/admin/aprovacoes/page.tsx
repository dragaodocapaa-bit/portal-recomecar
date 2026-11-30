import { requireAdmin } from "@/lib/auth";
import { Avatar, Empty, ConfirmButton } from "@/components/ui";
import { setAccountStatus, deleteAccount } from "@/app/actions";
import { fmtDate } from "@/lib/utils";
type Prof = any;
export default async function Page() {
  const { sb } = await requireAdmin();
  const [{ data: pend }, { data: rec }, { data: fams }, { data: fms }] = await Promise.all([
    sb.from("profiles").select("*").eq("status", "pendente").order("created_at"),
    sb.from("profiles").select("*").eq("status", "recusado").order("created_at", { ascending: false }).limit(30),
    sb.from("families").select("id,name,guardian_id"),
    sb.from("family_members").select("family_id,profile_id,full_name,relationship,is_child"),
  ]);
  type G = { family: { id: string; name: string; guardian_id: string }; guardian?: Prof; members: Prof[] };
  const groups = new Map<string, G>(); const singles: Prof[] = [];
  const grp = (fid: string) => { let g = groups.get(fid); if (!g) { const family = fams?.find((f) => f.id === fid); if (!family) return null; g = { family, members: [] }; groups.set(fid, g); } return g; };
  for (const p of pend ?? []) {
    const own = fams?.find((f) => f.guardian_id === p.id);
    const link = own ? null : fms?.find((x) => x.profile_id === p.id);
    const g = own ? grp(own.id) : link ? grp(link.family_id) : null;
    if (!g) singles.push(p); else if (own) g.guardian = p; else g.members.push(p);
  }
  const Row = ({ m, label, approve, reject, del, approveLabel = "Aprovar", approveMsg }: { m: Prof; label?: string; approve?: boolean; reject?: boolean; del?: boolean; approveLabel?: string; approveMsg?: string }) => (
    <li className="flex flex-wrap items-center gap-3 p-4"><Avatar src={m.avatar_url} name={m.full_name} size={44} />
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.full_name} {label && <span className="chip">{label}</span>}</p>
        <p className="truncate text-sm text-ink/60">{m.email} · {m.phone ?? "sem telefone"} · {m.city ? `${m.city}/${m.state}` : "sem cidade"} · cadastro em {fmtDate(m.created_at)}</p></div>
      {approve && <ConfirmButton className="btn !py-2" action={setAccountStatus.bind(null, m.id, "aprovado")} label={approveLabel} message={approveMsg ?? `Aprovar ${m.full_name}? A pessoa terá acesso ao portal.`} success="Conta aprovada" />}
      {reject && <ConfirmButton className="btn-danger" action={setAccountStatus.bind(null, m.id, "recusado")} label="Recusar" message={`Recusar o cadastro de ${m.full_name}?`} success="Cadastro recusado" />}
      {del && <ConfirmButton className="btn-ghost" action={deleteAccount.bind(null, m.id)} label="Excluir" message={`EXCLUIR a conta de ${m.full_name}? O login e o perfil serão apagados definitivamente.`} success="Conta excluída" />}
    </li>);
  const total = pend?.length ?? 0;
  return (
    <div className="space-y-6"><div><h1 className="text-3xl">Aprovações <span className="text-lg text-ink/50">({total})</span></h1>
      <p className="text-sm text-ink/60">Contas novas só acessam o portal depois de aprovadas. Aprovar o responsável aprova também os integrantes da família que ainda estão pendentes.</p></div>
      {total === 0 && <Empty title="Nenhuma conta aguardando" hint="Quando alguém se cadastrar, o pedido aparece aqui." />}
      {Array.from(groups.values()).map((g) => {
        const kids = (fms ?? []).filter((x) => x.family_id === g.family.id && !x.profile_id);
        return (
          <section key={g.family.id} className="card overflow-hidden">
            <div className="border-b border-line bg-mist px-4 py-3"><p className="font-display text-lg">{g.family.name}</p>
              <p className="text-xs text-ink/60">Família · {g.guardian ? "o responsável e os integrantes abaixo aguardam aprovação" : "integrantes novos de uma família já aprovada"}</p></div>
            <ul className="divide-y divide-line">
              {g.guardian && <Row m={g.guardian} label="Responsável" approve reject del approveLabel="Aprovar família toda" approveMsg={`Aprovar ${g.guardian.full_name} e todos os integrantes pendentes da família ${g.family.name}?`} />}
              {g.members.map((m) => <Row key={m.id} m={m} label={fms?.find((x) => x.profile_id === m.id)?.relationship ?? "Integrante"} approve reject del />)}
            </ul>
            {kids.length > 0 && <p className="border-t border-line px-4 py-3 text-sm text-ink/60">Sem conta: {kids.map((k) => `${k.full_name}${k.is_child ? " (criança)" : ""}`).join(", ")}</p>}
          </section>);
      })}
      {singles.length > 0 && <section className="space-y-2"><h2 className="text-xl">Cadastros individuais</h2><ul className="card divide-y divide-line">{singles.map((m) => <Row key={m.id} m={m} approve reject del />)}</ul></section>}
      {(rec ?? []).length > 0 && <section className="space-y-2"><h2 className="text-xl">Recusadas</h2><ul className="card divide-y divide-line">{rec!.map((m) => <Row key={m.id} m={m} approve del />)}</ul></section>}
    </div>);
}
