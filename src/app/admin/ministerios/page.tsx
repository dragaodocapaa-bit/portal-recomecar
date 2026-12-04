import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, Empty } from "@/components/ui";
import { Field } from "@/components/AdminBits";
import { saveMinistry } from "@/app/actions";

export default async function Page() {
  const { sb } = await requireAdmin();
  const { data } = await sb.from("ministries").select("id,name,description,ministry_members(count)").order("name");
  const list = (data ?? []) as { id: string; name: string; description: string | null; ministry_members: { count: number }[] }[];
  return (
    <div className="space-y-5"><div><h1 className="text-3xl">Ministérios</h1><p className="text-sm text-ink/60">Crie os grupos da igreja, inclua os membros e escolha os líderes. Líderes publicam avisos, reuniões e enquetes só para o grupo.</p></div>
      <section className="card p-5"><h2 className="mb-3 text-xl">Novo ministério</h2>
        <ActionForm action={saveMinistry} success="Ministério criado" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value="" />
          <Field label="Nome"><input name="name" required minLength={2} maxLength={80} className="input" placeholder="Ex.: Intercessão" /></Field>
          <Field label="Descrição (opcional)"><input name="description" maxLength={300} className="input" /></Field>
          <div className="sm:col-span-2"><Submit>Criar ministério</Submit></div></ActionForm></section>
      {list.length === 0 ? <Empty title="Nenhum ministério" hint="Crie o primeiro acima." /> :
        <ul className="card divide-y divide-line">{list.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.name}</p>
            <p className="truncate text-sm text-ink/60">{m.ministry_members?.[0]?.count ?? 0} participantes{m.description ? ` · ${m.description}` : ""}</p></div>
            <Link href={`/ministerios/${m.id}`} className="btn-ghost !py-2">Abrir mural</Link><Link href={`/admin/ministerios/${m.id}`} className="btn !py-2">Participantes</Link></li>))}</ul>}
    </div>);
}
