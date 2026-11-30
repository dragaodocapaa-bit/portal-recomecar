import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { fmtDate } from "@/lib/utils";
const L: Record<string, string> = { INSERT: "criou", UPDATE: "alterou", DELETE: "removeu" };
const T: Record<string, string> = { posts: "publicação", announcements: "aviso", events: "evento", financial_transactions: "lançamento financeiro", financial_categories: "categoria financeira", admin_permissions: "permissão de admin", families: "família", family_members: "integrante", profiles: "perfil", family_join_requests: "pedido de entrada em família" };
export default async function Page() {
  const { sb } = await requireAdmin();
  const [st, m7, posts, ev, logs, pend] = await Promise.all([
    sb.rpc("church_stats"),
    sb.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    sb.from("posts").select("id", { count: "exact", head: true }),
    sb.from("events").select("id", { count: "exact", head: true }).gte("starts_at", new Date().toISOString()),
    sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(8),
    sb.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendente"),
  ]);
  const s = st.data?.[0]; const cards = [["Membros ativos", s?.members], ["Famílias", s?.families], ["Pessoas em famílias", s?.family_people], ["Novos (30 dias)", m7.count], ["Publicações", posts.count], ["Eventos futuros", ev.count]];
  return (
    <div className="space-y-6"><h1 className="text-3xl">Visão geral</h1>
      {!!pend.count && <Link href="/admin/aprovacoes" className="card block border-dawn p-4 text-sm font-semibold">{pend.count} conta{pend.count === 1 ? "" : "s"} aguardando aprovação. Toque para revisar.</Link>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{cards.map(([l, v]) => <div key={l as string} className="card p-5"><p className="font-display text-4xl">{(v as number) ?? 0}</p><p className="text-sm text-ink/60">{l}</p></div>)}</div>
      <div className="flex flex-wrap gap-2">{[["/admin/publicacoes?novo=1", "Nova publicação"], ["/admin/avisos?novo=1", "Novo aviso"], ["/admin/agenda?novo=1", "Novo evento"]].map(([h, l]) => <Link key={h} href={h} className="btn">{l}</Link>)}</div>
      <section className="card p-5"><h2 className="mb-2 text-xl">Atividade recente</h2>
        {(logs.data ?? []).length === 0 ? <p className="py-4 text-sm text-ink/60">Nenhuma alteração registrada ainda.</p> : <ul className="divide-y divide-line text-sm">{logs.data!.map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><span>Um administrador {L[l.action]} {T[l.table_name] ?? l.table_name}</span><span className="shrink-0 text-ink/50">{fmtDate(l.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span></li>)}</ul>}</section>
    </div>);
}
