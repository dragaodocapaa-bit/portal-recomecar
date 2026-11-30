import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Avatar, Empty, ConfirmButton } from "@/components/ui";
import { setMemberActive, deleteAccount } from "@/app/actions";
import { fmtDate } from "@/lib/utils";
const PAGE = 20;
export default async function Page({ searchParams: sp }: { searchParams: { q?: string; familia?: string; de?: string; ate?: string; p?: string } }) {
  const { sb, user } = await requireAdmin(); const page = Math.max(1, Number(sp.p) || 1);
  const { data: fams } = await sb.from("families").select("id,name").order("name");
  let ids: string[] | null = null;
  if (sp.familia) { const { data } = await sb.from("family_members").select("profile_id").eq("family_id", sp.familia).not("profile_id", "is", null); ids = (data ?? []).map((x) => x.profile_id!); }
  let q = sb.from("profiles").select("*", { count: "exact" }).order("full_name").range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) q = q.ilike("full_name", `%${sp.q.replace(/[%,]/g, "")}%`);
  if (ids) q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  if (sp.de) q = q.gte("created_at", sp.de); if (sp.ate) q = q.lte("created_at", sp.ate + "T23:59:59");
  const { data, count } = await q;
  const { data: links } = await sb.from("family_members").select("profile_id,relationship,families(name)").in("profile_id", (data ?? []).length ? data!.map((x) => x.id) : ["00000000-0000-0000-0000-000000000000"]);
  const famOf = (id: string) => (links ?? []).find((l: any) => l.profile_id === id) as any;
  const pages = Math.ceil((count ?? 0) / PAGE);
  const qs = (n: number) => new URLSearchParams({ ...(sp.q && { q: sp.q }), ...(sp.familia && { familia: sp.familia }), ...(sp.de && { de: sp.de }), ...(sp.ate && { ate: sp.ate }), p: String(n) }).toString();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Membros <span className="text-lg text-ink/50">({count ?? 0})</span></h1><a href="/admin/export/members" className="btn-ghost">Exportar Excel</a></div>
      <form className="card grid gap-3 p-4 sm:grid-cols-5"><input name="q" defaultValue={sp.q} placeholder="Buscar por nome" className="input sm:col-span-2" />
        <select name="familia" defaultValue={sp.familia ?? ""} className="input"><option value="">Todas as famílias</option>{(fams ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
        <input type="date" name="de" defaultValue={sp.de} className="input" aria-label="Cadastrados a partir de" /><input type="date" name="ate" defaultValue={sp.ate} className="input" aria-label="Cadastrados até" />
        <button className="btn sm:col-span-5 sm:w-fit">Filtrar</button></form>
      {(data ?? []).length === 0 ? <Empty title="Nenhum membro encontrado" hint="Ajuste os filtros para ver outros resultados." /> :
        <ul className="card divide-y divide-line">{data!.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 p-4"><Avatar src={m.avatar_url} name={m.full_name} size={44} />
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.full_name} {!m.active && <span className="chip !bg-red-100 !text-red-800">Desativado</span>}{m.status === "pendente" && <span className="chip">Aguardando aprovação</span>}{m.status === "recusado" && <span className="chip !bg-red-100 !text-red-800">Recusado</span>}</p><p className="truncate text-sm text-ink/60">{famOf(m.id) ? `Família ${famOf(m.id).families?.name} (${famOf(m.id).relationship}) · ` : ""}{m.email} · {m.phone ?? "sem telefone"} · desde {fmtDate(m.created_at)}</p></div>
            <Link href={`/admin/membros/${m.id}`} className="btn-ghost !py-2">Ver / editar</Link>
            {m.id !== user.id && <ConfirmButton className={m.active ? "btn-danger" : "btn-ghost !py-2"} action={setMemberActive.bind(null, m.id, !m.active)} label={m.active ? "Desativar" : "Reativar"} message={m.active ? `Desativar ${m.full_name}? A pessoa perderá o acesso ao portal.` : `Reativar ${m.full_name}?`} success={m.active ? "Cadastro desativado" : "Cadastro reativado"} />}
            {m.id !== user.id && <ConfirmButton action={deleteAccount.bind(null, m.id)} label="Excluir" message={`EXCLUIR a conta de ${m.full_name}? O login e o perfil serão apagados definitivamente. Para apenas bloquear o acesso, use Desativar.`} success="Conta excluída" />}
          </li>))}</ul>}
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm">{page > 1 && <Link className="btn-ghost" href={`?${qs(page - 1)}`}>Anterior</Link>}<span>Página {page} de {pages}</span>{page < pages && <Link className="btn-ghost" href={`?${qs(page + 1)}`}>Próxima</Link>}</div>}
    </div>);
}
