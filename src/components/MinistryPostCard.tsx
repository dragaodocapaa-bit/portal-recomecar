"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, MapPin, Check } from "lucide-react";
import { ConfirmButton, toast } from "@/components/ui";
import { ShareButtons } from "@/components/ShareButtons";
import { voteMinistry, deleteMinistryPost } from "@/app/actions";
import { fmtDate, fmtTime } from "@/lib/utils";

export type MinistryOption = { id: string; label: string; count: number; mine: boolean; voters: { name: string; at: string }[] };
export type MinistryPost = { id: string; kind: "aviso" | "reuniao" | "enquete"; title: string; body: string | null; event_at: string | null; location: string | null; multiple: boolean; closes_at: string | null; created_at: string; author: string; options: MinistryOption[]; pending?: string[] };
const KIND = { aviso: "Aviso", reuniao: "Reunião", enquete: "Enquete" } as const;

export function MinistryPostCard({ post, ministryId, ministryName, canManage, isMember, memberCount, single }: { post: MinistryPost; ministryId: string; ministryName: string; canManage: boolean; isMember: boolean; memberCount: number; single?: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState<string | null>(null);
  const total = post.options.reduce((a, o) => a + Number(o.count), 0);
  const closed = !!post.closes_at && new Date(post.closes_at) < new Date();
  async function vote(id: string) {
    setBusy(id);
    try { const r = await voteMinistry(id, ministryId); if (r?.error) toast(r.error, "error"); else router.refresh(); }
    catch { toast("Falha de conexão. Tente novamente.", "error"); } finally { setBusy(null); }
  }
  return (
    <article className="card space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-2"><span className="chip">{KIND[post.kind]}</span>{closed && <span className="chip">Encerrada</span>}
        <span className="text-xs text-ink/60">{post.author ? `${post.author} · ` : ""}{fmtDate(post.created_at)}</span>
        {canManage && <span className="ml-auto flex flex-wrap items-center gap-2"><ShareButtons title={post.title} path={`/ministerios/${ministryId}/${post.id}`} cta="Abra o link, entre na sua conta e responda:"
          lines={[`Ministério: ${ministryName}`, ...(post.kind === "reuniao" && post.event_at ? [`Data: ${fmtDate(post.event_at, { weekday: "long", day: "2-digit", month: "long" })} às ${fmtTime(post.event_at)}`, ...(post.location ? [`Local: ${post.location}`] : [])] : [])]} /><ConfirmButton className="btn-ghost !py-1.5 text-sm" label="Excluir" message="Excluir esta publicação do grupo? As respostas também serão apagadas." success="Publicação excluída" action={() => deleteMinistryPost(post.id, ministryId)} /></span>}</div>
      <h3 className="text-xl leading-tight">{post.title}</h3>
      {post.kind === "reuniao" && post.event_at && (
        <ul className="space-y-1.5 rounded-xl bg-pine-soft p-3 text-sm">
          <li className="flex items-center gap-2"><CalendarDays size={16} className="shrink-0" /><span className="capitalize">{fmtDate(post.event_at, { weekday: "long", day: "2-digit", month: "long" })}</span></li>
          <li className="flex items-center gap-2"><Clock size={16} className="shrink-0" />{fmtTime(post.event_at)}</li>
          {post.location && <li className="flex items-center gap-2"><MapPin size={16} className="shrink-0" />{post.location}</li>}</ul>)}
      {post.body && <p className="whitespace-pre-line text-ink/80">{post.body}</p>}
      {post.options.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{post.kind === "reuniao" ? "Você vai?" : post.multiple ? "Marque uma ou mais opções" : "Escolha uma opção"}</p>
          <ul className="space-y-2">{post.options.map((o) => { const pct = total ? Math.round((Number(o.count) / total) * 100) : 0; return (
            <li key={o.id}>
              <button type="button" disabled={!isMember || closed || busy !== null} onClick={() => vote(o.id)} aria-pressed={o.mine}
                className={`relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm transition ${o.mine ? "border-ink bg-white font-semibold" : "border-line bg-white hover:border-ink/40"} disabled:cursor-not-allowed disabled:opacity-80`}>
                <span className="absolute inset-y-0 left-0 bg-pine-soft" style={{ width: `${pct}%` }} aria-hidden />
                <span className="relative flex items-center justify-between gap-2"><span className="flex items-center gap-2">{o.mine && <Check size={16} />}{o.label}</span><span className="tabular-nums text-ink/70">{o.count} · {pct}%</span></span>
              </button>
            </li>); })}</ul>
          {canManage && (
            <details className="rounded-xl border border-line bg-white p-3 text-sm" open={single}>
              <summary className="cursor-pointer font-semibold">Detalhes das respostas (só líderes e administradores veem)</summary>
              <div className="mt-3 space-y-3">
                {post.options.map((o) => (
                  <div key={o.id}><p className="font-semibold">{o.label} <span className="font-normal text-ink/60">({o.count})</span></p>
                    {o.voters.length === 0 ? <p className="text-ink/50">Ninguém ainda.</p> :
                      <ul className="mt-1 space-y-0.5">{o.voters.map((v, i) => <li key={i} className="flex justify-between gap-3"><span>{v.name}</span><span className="text-xs text-ink/50">{fmtDate(v.at, { day: "2-digit", month: "2-digit" })} {fmtTime(v.at)}</span></li>)}</ul>}</div>))}
                <div><p className="font-semibold">Ainda não responderam <span className="font-normal text-ink/60">({post.pending?.length ?? 0})</span></p>
                  <p className="text-ink/70">{(post.pending ?? []).length ? post.pending!.join(", ") : "Todos já responderam."}</p></div>
              </div></details>)}
          <p className="text-xs text-ink/60">{!post.multiple ? `${total} de ${memberCount} responderam` : `${total} respostas`}{!isMember && " · você está vendo como administrador"}{closed && " · votação encerrada"}</p>
        </div>)}
    </article>);
}
