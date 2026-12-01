import { requireAdmin } from "@/lib/auth";
import { Avatar, Empty, ConfirmButton, ChildBadge } from "@/components/ui";
import { setAccountStatus, deleteAccount } from "@/app/actions";
import { fmtDate, isChildProfile } from "@/lib/utils";
type Prof = any;
export default async function Page() {
  const { sb } = await requireAdmin();
  const [{ data: pend }, { data: rec }] = await Promise.all([
    sb.from("profiles").select("*").eq("status", "pendente").order("created_at"),
    sb.from("profiles").select("*").eq("status", "recusado").order("created_at", { ascending: false }).limit(30),
  ]);
  const Row = ({ m, approve, reject, del }: { m: Prof; approve?: boolean; reject?: boolean; del?: boolean }) => (
    <li className="flex flex-wrap items-center gap-3 p-4"><Avatar src={m.avatar_url} name={m.full_name} size={44} />
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{isChildProfile(m) && <ChildBadge />}{m.full_name}</p>
        <p className="truncate text-sm text-ink/60">{m.guardian_email ? `Responsável: ${m.guardian_email}` : m.email} · {m.phone ?? "sem telefone"} · {m.city ? `${m.city}/${m.state}` : "sem cidade"} · cadastro em {fmtDate(m.created_at)}</p></div>
      {approve && <ConfirmButton className="btn !py-2" action={setAccountStatus.bind(null, m.id, "aprovado")} label="Aprovar" message={`Aprovar ${m.full_name}? A pessoa terá acesso ao portal.`} success="Conta aprovada" />}
      {reject && <ConfirmButton className="btn-danger" action={setAccountStatus.bind(null, m.id, "recusado")} label="Recusar" message={`Recusar o cadastro de ${m.full_name}?`} success="Cadastro recusado" />}
      {del && <ConfirmButton className="btn-ghost" action={deleteAccount.bind(null, m.id)} label="Excluir" message={`EXCLUIR a conta de ${m.full_name}? O login e o perfil serão apagados definitivamente.`} success="Conta excluída" />}
    </li>);
  const total = pend?.length ?? 0;
  return (
    <div className="space-y-6"><div><h1 className="text-3xl">Aprovações <span className="text-lg text-ink/50">({total})</span></h1>
      <p className="text-sm text-ink/60">Contas novas só acessam o portal depois de aprovadas.</p></div>
      {total === 0 && <Empty title="Nenhuma conta aguardando" hint="Quando alguém se cadastrar, o pedido aparece aqui." />}
      {total > 0 && <ul className="card divide-y divide-line">{pend!.map((m) => <Row key={m.id} m={m} approve reject del />)}</ul>}
      {(rec ?? []).length > 0 && <section className="space-y-2"><h2 className="text-xl">Recusadas</h2><ul className="card divide-y divide-line">{rec!.map((m) => <Row key={m.id} m={m} approve del />)}</ul></section>}
    </div>);
}
