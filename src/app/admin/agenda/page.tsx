import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Empty } from "@/components/ui";
import { Field, Header, VisibilityField } from "@/components/AdminBits";
import { ShareButtons } from "@/components/ShareButtons";
import { saveEvent, setEventStatus, deleteEvent } from "@/app/actions";
import { fmtDate, fmtTime, isoToBrtInput } from "@/lib/utils";
const CATS = ["Culto", "Reunião", "Congresso", "Evento especial", "Jovens", "Infantil", "Ensaio", "Campanha", "Data comemorativa"];
export default async function Page({ searchParams: sp }: { searchParams: { novo?: string; edit?: string; todos?: string } }) {
  const { sb } = await requireAdmin();
  let q = sb.from("events").select("*").order("starts_at").limit(300); if (!sp.todos) q = q.gte("starts_at", new Date(Date.now() - 864e5).toISOString());
  const { data } = await q; let cur = sp.edit ? data?.find((p) => p.id === sp.edit) : null;
  if (sp.edit && !cur) cur = (await sb.from("events").select("*").eq("id", sp.edit).maybeSingle()).data;
  const editing = !!(sp.novo || cur);
  return (
    <div className="space-y-5"><Header title="Agenda" newHref="/admin/agenda?novo=1" editing={editing} />
      {editing && (
        <section className="card p-5"><h2 className="mb-3 text-xl">{cur ? "Editar evento" : "Novo evento"}</h2>
          <ActionForm action={saveEvent} success="Evento salvo" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={cur?.id ?? ""} />
            <Field label="Título" full><input name="title" required defaultValue={cur?.title} className="input" /></Field>
            <Field label="Descrição" full><textarea name="description" rows={3} defaultValue={cur?.description ?? ""} className="input" /></Field>
            <Field label="Início (horário de Brasília)"><input type="datetime-local" name="starts_at" required defaultValue={isoToBrtInput(cur?.starts_at)} className="input" /></Field>
            <Field label="Término"><input type="datetime-local" name="ends_at" defaultValue={isoToBrtInput(cur?.ends_at)} className="input" /></Field>
            <Field label="Local"><input name="location" defaultValue={cur?.location ?? ""} className="input" /></Field>
            <Field label="Responsável"><input name="responsible" defaultValue={cur?.responsible ?? ""} className="input" /></Field>
            <Field label="Categoria"><select name="category" defaultValue={cur?.category ?? "Culto"} className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Status"><select name="status" defaultValue={cur?.status ?? "confirmado"} className="input"><option value="confirmado">Confirmado</option><option value="cancelado">Cancelado</option></select></Field>
            <Field label="Imagem de divulgação (opcional)" full><input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" /></Field>
            <VisibilityField def={cur?.visibility} />
            {!cur && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify_email" defaultChecked className="h-4 w-4" />Avisar todos os membros por e-mail (só vale para evento público e confirmado)</label>}
            {!cur && <Field label="Repetir semanalmente (vezes, incluindo esta) — ex.: 52 para o ano todo"><input type="number" name="repeat_weeks" min={1} max={60} defaultValue={1} className="input" /></Field>}
            <div className="sm:col-span-2"><Submit>{cur ? "Salvar alterações" : "Cadastrar evento"}</Submit></div></ActionForm></section>)}
      <div className="flex gap-2 text-sm"><Link href="/admin/agenda" className={`chip ${!sp.todos ? "" : "opacity-60"}`}>Próximos</Link><Link href="/admin/agenda?todos=1" className={`chip ${sp.todos ? "" : "opacity-60"}`}>Todos</Link></div>
      {(data ?? []).length === 0 ? <Empty title="Nenhum evento" hint="Cadastre cultos, reuniões e eventos do ano." /> :
        <ul className="card divide-y divide-line">{data!.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className={`truncate font-semibold ${e.status === "cancelado" ? "line-through text-ink/50" : ""}`}>{e.title}</p>
            <p className="text-sm text-ink/60">{fmtDate(e.starts_at, { weekday: "short", day: "2-digit", month: "short", year: "numeric" })} · {fmtTime(e.starts_at)} · {e.category}{e.location ? ` · ${e.location}` : ""} {e.visibility === "link" && <span className="chip">Só com o link</span>}</p></div>
            <ShareButtons token={e.share_token} title={e.title} lines={[`Data: ${fmtDate(e.starts_at, { weekday: "long", day: "2-digit", month: "long" })} às ${fmtTime(e.starts_at)}`, ...(e.location ? [`Local: ${e.location}`] : [])]} />
            <Link href={`/admin/agenda?edit=${e.id}${sp.todos ? "&todos=1" : ""}`} className="btn-ghost !py-2">Editar</Link>
            <ConfirmButton className="btn-ghost !py-2" action={setEventStatus.bind(null, e.id, e.status === "cancelado" ? "confirmado" : "cancelado")} label={e.status === "cancelado" ? "Reativar" : "Cancelar"} message={e.status === "cancelado" ? "Reativar este evento?" : "Cancelar este evento? Os membros serão notificados."} success="Status atualizado" />
            <ConfirmButton action={deleteEvent.bind(null, e.id)} label="Excluir" message="Excluir este evento definitivamente?" /></li>))}</ul>}
    </div>);
}
