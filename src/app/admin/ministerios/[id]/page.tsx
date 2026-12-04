import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Avatar, Empty, ChildBadge } from "@/components/ui";
import { Field } from "@/components/AdminBits";
import { saveMinistry, deleteMinistry, addMinistryMember, setMinistryRole, removeMinistryMember } from "@/app/actions";
import { isChildProfile } from "@/lib/utils";

export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requireAdmin();
  const { data: m } = await sb.from("ministries").select("*").eq("id", params.id).maybeSingle(); if (!m) notFound();
  const [{ data: mm }, { data: profs }] = await Promise.all([
    sb.from("ministry_members").select("profile_id,role,profiles(full_name,avatar_url,guardian_email,birth_date)").eq("ministry_id", m.id),
    sb.from("profiles").select("id,full_name,guardian_email,birth_date").eq("status", "aprovado").eq("active", true).order("full_name").limit(3000),
  ]);
  const crew = ((mm ?? []) as any[]).map((x) => ({ id: x.profile_id as string, role: x.role as string, p: x.profiles })).sort((a, b) => (a.role === b.role ? String(a.p?.full_name).localeCompare(String(b.p?.full_name)) : a.role === "lider" ? -1 : 1));
  const inIt = new Set(crew.map((c) => c.id)); const options = (profs ?? []).filter((p) => !inIt.has(p.id));
  return (
    <div className="space-y-5">
      <Link href="/admin/ministerios" className="inline-flex items-center gap-1 text-sm font-semibold text-pine"><ArrowLeft size={15} />Ministérios</Link>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{m.name}</h1><Link href={`/ministerios/${m.id}`} className="btn-ghost">Abrir mural do grupo</Link></div>
      <section className="card p-5"><h2 className="mb-3 text-xl">Dados do ministério</h2>
        <ActionForm action={saveMinistry} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={m.id} />
          <Field label="Nome"><input name="name" required minLength={2} maxLength={80} defaultValue={m.name} className="input" /></Field>
          <Field label="Descrição"><input name="description" maxLength={300} defaultValue={m.description ?? ""} className="input" /></Field>
          <div className="sm:col-span-2"><Submit>Salvar</Submit></div></ActionForm></section>
      <section className="card p-5"><h2 className="mb-3 text-xl">Adicionar participante</h2>
        <ActionForm action={addMinistryMember} success="Participante adicionado" resetOnSuccess className="grid gap-3 sm:grid-cols-3"><input type="hidden" name="ministry_id" value={m.id} />
          <Field label="Membro"><select name="profile_id" required defaultValue="" className="input"><option value="" disabled>Selecione</option>{options.map((p) => <option key={p.id} value={p.id}>{p.full_name}{isChildProfile(p) ? " (criança)" : ""}</option>)}</select></Field>
          <Field label="Função"><select name="role" className="input"><option value="membro">Participante</option><option value="lider">Líder (pode publicar no mural)</option></select></Field>
          <div className="sm:self-end"><Submit>Adicionar</Submit></div></ActionForm></section>
      <section className="space-y-2"><h2 className="text-xl">Participantes <span className="text-base text-ink/50">({crew.length})</span></h2>
        {crew.length === 0 ? <Empty title="Ninguém neste ministério ainda" hint="Adicione participantes no formulário acima." /> :
          <ul className="card divide-y divide-line">{crew.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-4"><Avatar src={c.p?.avatar_url} name={c.p?.full_name ?? "?"} size={40} />
              <p className="min-w-0 flex-1 truncate font-semibold">{c.p && isChildProfile(c.p) && <ChildBadge />}{c.p?.full_name}{c.role === "lider" && <span className="chip ml-2">Líder</span>}</p>
              <ConfirmButton className="btn-ghost !py-2" label={c.role === "lider" ? "Tirar liderança" : "Tornar líder"} message={c.role === "lider" ? "Tirar a função de líder desta pessoa?" : "Tornar esta pessoa líder? Ela poderá publicar avisos, reuniões e enquetes no grupo."} success="Função atualizada" action={setMinistryRole.bind(null, m.id, c.id, c.role === "lider" ? "membro" : "lider")} />
              <ConfirmButton label="Remover" message="Remover esta pessoa do ministério?" success="Removido do ministério" action={removeMinistryMember.bind(null, m.id, c.id)} /></li>))}</ul>}</section>
      <section className="card p-5"><h2 className="mb-2 text-xl">Excluir ministério</h2><p className="mb-3 text-sm text-ink/60">Apaga o grupo e tudo o que foi publicado nele (avisos, reuniões, enquetes e respostas).</p>
        <ConfirmButton label="Excluir ministério" message={`EXCLUIR o ministério ${m.name} e todo o conteúdo dele? Não dá para desfazer.`} success="Ministério excluído" action={deleteMinistry.bind(null, m.id)} /></section>
    </div>);
}
