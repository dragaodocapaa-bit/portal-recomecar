import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Avatar, Empty } from "@/components/ui";
export default async function Page({ searchParams }: { searchParams: { q?: string } }) {
  const { sb } = await requireAdmin();
  let q = sb.from("families").select("id,name,phone,guardian:profiles!families_guardian_id_fkey(full_name,avatar_url),family_members(count)").order("name");
  if (searchParams.q) q = q.ilike("name", `%${searchParams.q.replace(/[%,]/g, "")}%`);
  const { data } = await q;
  return (
    <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Famílias <span className="text-lg text-ink/50">({data?.length ?? 0})</span></h1><a href="/admin/export/families" className="btn-ghost">Exportar Excel</a></div>
      <form className="flex gap-2"><input name="q" defaultValue={searchParams.q} placeholder="Buscar família" className="input" /><button className="btn">Buscar</button></form>
      {(data ?? []).length === 0 ? <Empty title="Nenhuma família cadastrada" hint="As famílias aparecem aqui quando os membros se cadastram." /> :
        <div className="grid gap-3 sm:grid-cols-2">{data!.map((f: any) => (
          <Link key={f.id} href={`/admin/familias/${f.id}`} className="card flex items-center gap-3 p-4 transition hover:border-pine"><Avatar src={f.guardian?.avatar_url} name={f.guardian?.full_name ?? f.name} size={52} />
            <div className="min-w-0"><p className="truncate font-display text-lg">{f.name}</p><p className="truncate text-sm text-ink/60">{f.guardian?.full_name} · {f.family_members?.[0]?.count ?? 0} integrantes</p></div></Link>))}</div>}
    </div>);
}
