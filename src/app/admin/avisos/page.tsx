import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Empty } from "@/components/ui";
import { Field, Check, Header, VisibilityField } from "@/components/AdminBits";
import { ShareButtons } from "@/components/ShareButtons";
import { saveAnnouncement, deleteAnnouncement } from "@/app/actions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fmtDate, isoToBrtInput } from "@/lib/utils";
const CATS = ["Importante", "Geral", "Ministério", "Programação", "Reuniões", "Informações"];
export default async function Page({ searchParams: sp }: { searchParams: { novo?: string; edit?: string } }) {
  const { sb } = await requireAdmin();
  const { data } = await sb.from("announcements").select("*").order("published_at", { ascending: false }).limit(100);
  const { data: logs } = (data ?? []).length ? await supabaseAdmin().from("email_log").select("ref_id").eq("kind", "novo").in("ref_id", data!.map((a) => a.id)) : { data: [] as { ref_id: string }[] };
  const mailed = new Set((logs ?? []).map((l) => l.ref_id));
  const cur = sp.edit ? data?.find((p) => p.id === sp.edit) : null; const editing = !!(sp.novo || cur);
  return (
    <div className="space-y-5"><Header title="Mural de Avisos" newHref="/admin/avisos?novo=1" editing={editing} />
      {editing && (
        <section className="card p-5"><h2 className="mb-3 text-xl">{cur ? "Editar aviso" : "Novo aviso"}</h2>
          <ActionForm action={saveAnnouncement} success="Aviso publicado" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={cur?.id ?? ""} />
            <Field label="Título" full><input name="title" required defaultValue={cur?.title} className="input" /></Field>
            <Field label="Descrição" full><textarea name="body" rows={4} defaultValue={cur?.body ?? ""} className="input" /></Field>
            <Field label="Categoria"><select name="category" defaultValue={cur?.category ?? "Geral"} className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Prioridade"><select name="priority" defaultValue={cur?.priority ?? "normal"} className="input"><option value="normal">Normal</option><option value="importante">Importante</option><option value="urgente">Urgente</option></select></Field>
            <Field label="Publicar em (vazio = agora)"><input type="datetime-local" name="published_at" defaultValue={cur ? isoToBrtInput(cur.published_at) : ""} className="input" /></Field>
            <Field label="Válido até (opcional)"><input type="datetime-local" name="expires_at" defaultValue={isoToBrtInput(cur?.expires_at)} className="input" /></Field>
            <Field label="Data e hora do aviso (opcional — se preencher, os membros recebem lembrete por e-mail 1 dia e algumas horas antes)" full><input type="datetime-local" name="event_at" defaultValue={isoToBrtInput(cur?.event_at)} className="input" /></Field>
            <Field label="Imagem (opcional)" full><input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" /></Field>
            <VisibilityField def={cur?.visibility} />
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify_email" defaultChecked={cur ? !!cur.notify_email : true} className="h-4 w-4 accent-[#262626]" />Avisar todos os membros por e-mail (só vale para aviso "Todos os membros"; se a publicação for agendada, o e-mail sai na hora marcada)</label>
            <Check name="pinned" label="Fixar no topo do dashboard e do mural" def={cur?.pinned} />
            <div className="sm:col-span-2"><Submit>{cur ? "Salvar alterações" : "Publicar aviso"}</Submit></div></ActionForm></section>)}
      {(data ?? []).length === 0 ? <Empty title="Nenhum aviso" hint="Publique comunicados para toda a igreja." /> :
        <ul className="card divide-y divide-line">{data!.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{a.title}</p>
            <p className="text-sm text-ink/60">{a.category} · {a.priority} · {fmtDate(a.published_at)}{a.expires_at ? ` · até ${fmtDate(a.expires_at)}` : ""} {a.pinned && <span className="chip">Fixado</span>} {a.expires_at && new Date(a.expires_at) < new Date() && <span className="chip !bg-red-100 !text-red-800">Expirado</span>} {a.visibility === "link" && <span className="chip">Só com o link</span>} {a.event_at && <span className="chip">Evento em {fmtDate(a.event_at)}</span>} {mailed.has(a.id) ? <span className="chip">E-mail enviado</span> : a.notify_email && a.visibility === "membros" && <span className="chip !bg-dawn/25 !text-ink">E-mail pendente</span>}</p></div>
            <ShareButtons token={a.share_token} title={a.title} />
            <Link href={`/admin/avisos?edit=${a.id}`} className="btn-ghost !py-2">Editar</Link><ConfirmButton action={deleteAnnouncement.bind(null, a.id)} label="Excluir" message="Excluir este aviso?" /></li>))}</ul>}
    </div>);
}
