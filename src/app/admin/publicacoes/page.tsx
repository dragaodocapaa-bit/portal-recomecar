import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton, Empty } from "@/components/ui";
import { Field, Check, Header, VisibilityField } from "@/components/AdminBits";
import { ShareButtons } from "@/components/ShareButtons";
import { savePost, deletePost } from "@/app/actions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fmtDate, isoToBrtInput } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */
const CATS = ["Culto", "Evento", "Reunião", "Programação especial", "Campanha", "Congresso", "Aviso importante", "Geral"];
export default async function Page({ searchParams: sp }: { searchParams: { novo?: string; edit?: string } }) {
  const { sb } = await requireAdmin();
  const { data } = await sb.from("posts").select("*").order("published_at", { ascending: false }).limit(100);
  const { data: logs } = (data ?? []).length ? await supabaseAdmin().from("email_log").select("ref_id").eq("kind", "novo").in("ref_id", data!.map((a) => a.id)) : { data: [] as { ref_id: string }[] };
  const mailed = new Set((logs ?? []).map((l) => l.ref_id));
  const cur = sp.edit ? data?.find((p) => p.id === sp.edit) : null; const editing = !!(sp.novo || cur);
  return (
    <div className="space-y-5"><Header title="Publicações" newHref="/admin/publicacoes?novo=1" editing={editing} />
      {editing && (
        <section className="card p-5"><h2 className="mb-3 text-xl">{cur ? "Editar publicação" : "Nova publicação"}</h2>
          <ActionForm action={savePost} success="Publicado" className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={cur?.id ?? ""} />
            <Field label="Título" full><input name="title" required defaultValue={cur?.title} className="input" /></Field>
            <Field label="Descrição" full><textarea name="description" rows={4} defaultValue={cur?.description ?? ""} className="input" /></Field>
            <Field label={`Imagem de capa${cur?.cover_url ? " (envie outra para trocar)" : ""} — JPG, PNG ou WebP, até 5 MB`} full><input type="file" name="cover" accept="image/jpeg,image/png,image/webp" className="input" />{cur?.cover_url && <img src={cur.cover_url} alt="" className="mt-2 h-28 rounded-xl object-cover" />}</Field>
            <Field label="Categoria"><select name="category" defaultValue={cur?.category ?? "Geral"} className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Publicar em (deixe vazio para publicar agora)"><input type="datetime-local" name="published_at" defaultValue={cur ? isoToBrtInput(cur.published_at) : ""} className="input" /></Field>
            <Field label="Data do evento"><input type="date" name="event_date" defaultValue={cur?.event_date ?? ""} className="input" /></Field>
            <Field label="Horário"><input type="time" name="event_time" defaultValue={cur?.event_time?.slice(0, 5) ?? ""} className="input" /></Field>
            <Field label="Texto do botão (opcional)"><input name="cta_label" defaultValue={cur?.cta_label ?? ""} placeholder="Quero participar" className="input" /></Field>
            <Field label="Link do botão (opcional)"><input type="url" name="cta_url" defaultValue={cur?.cta_url ?? ""} placeholder="https://" className="input" /></Field>
            <VisibilityField def={cur?.visibility} />
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify_email" defaultChecked={cur ? !!cur.notify_email : true} className="h-4 w-4 accent-[#262626]" />Avisar todos os membros por e-mail agora e lembrar 1 dia e algumas horas antes da data do evento (só vale para "Todos os membros"; se a publicação for agendada, o e-mail sai na hora marcada)</label>
            <Check name="featured" label="Destacar no topo do dashboard" def={cur?.featured} />
            <div className="sm:col-span-2"><Submit>{cur ? "Salvar alterações" : "Publicar"}</Submit></div>
          </ActionForm></section>)}
      {(data ?? []).length === 0 ? <Empty title="Nenhuma publicação" hint="Crie a primeira para ela aparecer no dashboard de todos os membros." /> :
        <ul className="card divide-y divide-line">{data!.map((p) => { const sched = new Date(p.published_at) > new Date(); return (
          <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
            {p.cover_url ? <img src={p.cover_url} alt="" className="h-14 w-20 rounded-lg object-cover" /> : <div className="h-14 w-20 rounded-lg bg-pine-soft" />}
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.title}</p><p className="text-sm text-ink/60">{p.category} · {fmtDate(p.published_at)} {sched && <span className="chip !bg-dawn/25 !text-ink">Agendada</span>} {p.featured && <span className="chip">Destaque</span>} {p.visibility === "link" && <span className="chip">Só com o link</span>} {mailed.has(p.id) ? <span className="chip">E-mail enviado</span> : p.notify_email && p.visibility === "membros" && <span className="chip !bg-dawn/25 !text-ink">E-mail pendente</span>}</p></div>
            <ShareButtons token={p.share_token} title={p.title} lines={p.event_date ? [`Data: ${fmtDate(p.event_date + "T12:00:00-03:00", { weekday: "long", day: "2-digit", month: "long" })}${p.event_time ? ` às ${p.event_time.slice(0, 5)}` : ""}`] : []} />
            <Link href={`/admin/publicacoes?edit=${p.id}`} className="btn-ghost !py-2">Editar</Link><ConfirmButton action={deletePost.bind(null, p.id)} label="Excluir" message="Excluir esta publicação? Ela sairá do dashboard de todos." /></li>); })}</ul>}
    </div>);
}
