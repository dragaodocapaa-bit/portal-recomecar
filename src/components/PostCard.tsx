import { fmtDate } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */
export function PostCard({ p, big }: { p: any; big?: boolean }) {
  const when = p.event_date ? fmtDate(p.event_date + "T12:00:00-03:00", { day: "2-digit", month: "long" }) + (p.event_time ? ` · ${p.event_time.slice(0, 5)}` : "") : fmtDate(p.published_at);
  return (
    <article className={`group card overflow-hidden ${big ? "md:flex md:min-h-[22rem]" : ""}`}>
      <div className={`relative overflow-hidden bg-pine-soft ${big ? "aspect-[16/10] md:aspect-auto md:w-3/5" : "aspect-[16/10]"}`}>
        {p.cover_url ? <img src={p.cover_url} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center font-display text-3xl text-pine/40">Recomeçar</div>}
        <span className="chip absolute left-3 top-3 bg-white/95">{p.category}</span>
      </div>
      <div className={`flex flex-col gap-2 p-5 ${big ? "md:w-2/5 md:justify-center md:p-8" : ""}`}>
        <p className="text-sm font-semibold text-pine">{when}</p>
        <h3 className={big ? "font-display text-3xl leading-tight" : "font-display text-xl leading-snug"}>{p.title}</h3>
        {p.description && <p className={`text-ink/70 ${big ? "" : "line-clamp-3 text-sm"}`}>{p.description}</p>}
        {p.cta_url && <a href={p.cta_url} target="_blank" rel="noopener noreferrer" className="btn mt-2 w-fit">{p.cta_label || "Saiba mais"}</a>}
      </div>
    </article>
  );
}
