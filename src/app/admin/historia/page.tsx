import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ConfirmButton } from "@/components/ui";
import { HistoryUploader } from "@/components/HistoryUploader";
import { removeHistoryPhoto } from "@/app/actions";
import { HISTORY_CHAPTERS, HISTORY_DEFAULTS, HISTORY_MAX_PHOTOS, parseHistory } from "@/lib/history";
/* eslint-disable @next/next/no-img-element */

export default async function Page() {
  const { sb } = await requireAdmin();
  const { data } = await sb.from("app_settings").select("value").eq("key", "history_photos").maybeSingle();
  const photos = parseHistory(data?.value);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl">Nossa história</h1>
        <p className="max-w-2xl text-sm text-ink/60">O texto da história já está na página. Aqui você escolhe as fotos que aparecem em cada capítulo, surgindo aos poucos enquanto o membro rola a página. Até {HISTORY_MAX_PHOTOS} fotos por capítulo; capítulo sem foto fica só com o texto.</p></div>
        <Link href="/historia" className="btn-ghost">Ver como os membros veem</Link></div>
      {HISTORY_CHAPTERS.map((c) => { const list = photos[String(c.n)] ?? []; return (
        <section key={c.n} id={`cap-${c.n}`} className="card space-y-4 p-5">
          <h2 className="text-xl">{c.n}. {c.title} <span className="text-sm text-ink/50">({list.length}/{HISTORY_MAX_PHOTOS} fotos)</span></h2>
          {list.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{list.map((u) => (
            <li key={u} className="space-y-2"><img src={u} alt="" className="aspect-square w-full rounded-xl object-cover" />
              <ConfirmButton className="btn-danger w-full" label="Remover" message="Remover esta foto do capítulo?" success="Foto removida" action={removeHistoryPhoto.bind(null, c.n, u)} /></li>))}</ul>}
          {list.length === 0 && (HISTORY_DEFAULTS[String(c.n)] ?? []).length > 0 && (
            <div className="space-y-2"><p className="text-sm text-ink/60">Fotos que já vêm no site (aparecem enquanto você não enviar outras para este capítulo):</p>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{HISTORY_DEFAULTS[String(c.n)].map((u) => <li key={u}><img src={u} alt="" className="aspect-square w-full rounded-xl object-cover opacity-80" /></li>)}</ul></div>)}
          <HistoryUploader chapter={c.n} remaining={HISTORY_MAX_PHOTOS - list.length} />
        </section>); })}
    </div>);
}
