"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, MapPin, Check } from "lucide-react";
import { ConfirmButton, toast } from "@/components/ui";
import { voteMinistry, deleteMinistryPost } from "@/app/actions";
import { fmtDate, fmtTime } from "@/lib/utils";

export type MinistryOption = { id: string; label: string; count: number; mine: boolean; voters: string[] };
export type MinistryPost = { id: string; kind: "aviso" | "reuniao" | "enquete"; title: string; body: string | null; event_at: string | null; location: string | null; multiple: boolean; closes_at: string | null; created_at: string; author: string; options: MinistryOption[] };
const KIND = { aviso: "Aviso", reuniao: "Reunião", enquete: "Enquete" } as const;

export function MinistryPostCard({ post, ministryId, canManage, isMember, memberCount }: { post: MinistryPost; ministryId: string; canManage: boolean; isMember: boolean; memberCount: number }) {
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
        {canManage && <span className="ml-auto"><ConfirmButton className="btn-ghost !py-1.5 text-sm" label="Excluir" message="Excluir esta publicação do grupo? As respostas também serão apagadas." success="Publicação excluída" action={() => deleteMinistryPost(post.id, ministryId)} /></span>}</div>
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
              {post.kind === "reuniao" && o.voters.length > 0 && <p className="mt-1 px-1 text-xs text-ink/60">{o.voters.join(", ")}</p>}
            </li>); })}</ul>
          <p className="text-xs text-ink/60">{!post.multiple ? `${total} de ${memberCount} responderam` : `${total} respostas`}{!isMember && " · você está vendo como administrador"}{closed && " · votação encerrada"}</p>
        </div>)}
    </article>);
}
