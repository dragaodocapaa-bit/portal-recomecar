"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
/* eslint-disable @next/next/no-img-element */

export type CarouselPost = {
  id: string; title: string; description: string | null; cover_url: string | null;
  category: string; when: string; cta_url: string | null; cta_label: string | null;
};

export function PostCarousel({ posts }: { posts: CarouselPost[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const last = posts.length - 1;

  function go(n: number) {
    const el = ref.current; if (!el) return;
    const slide = el.children[Math.max(0, Math.min(n, last))] as HTMLElement | undefined;
    if (slide) el.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
  }
  function onScroll() {
    const el = ref.current; if (!el) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) return setActive(last);
    let best = 0, dist = Infinity;
    Array.from(el.children).forEach((c, i) => { const d = Math.abs((c as HTMLElement).offsetLeft - el.scrollLeft); if (d < dist) { dist = d; best = i; } });
    setActive(best);
  }

  return (
    <div role="region" aria-roledescription="carrossel" aria-label="Publicações da igreja" className="space-y-3">
      <ul ref={ref} onScroll={onScroll} className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {posts.map((p, i) => (
          <li key={p.id} aria-roledescription="slide" aria-label={`${i + 1} de ${posts.length}`} className="w-[82%] shrink-0 snap-start sm:w-72 lg:w-80">
            <article className="card flex h-full flex-col overflow-hidden">
              <div className="flex flex-col gap-1.5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="chip">{p.category}</span>
                  <p className="text-xs font-semibold text-pine">{p.when}</p>
                </div>
                <h3 className="font-display text-lg leading-snug">{p.title}</h3>
                {p.description && <p className="line-clamp-2 text-sm text-ink/70">{p.description}</p>}
                {p.cta_url && <a href={p.cta_url} target="_blank" rel="noopener noreferrer" className="btn mt-1 w-fit !px-3 !py-1.5">{p.cta_label || "Saiba mais"}</a>}
              </div>
              <div className="mt-auto bg-pine-soft">
                {p.cover_url
                  ? <img src={p.cover_url} alt={p.title} loading="lazy" className="mx-auto max-h-80 w-full object-contain" />
                  : <div className="grid h-32 place-items-center font-display text-2xl text-pine/40">Recomeçar</div>}
              </div>
            </article>
          </li>
        ))}
      </ul>
      {posts.length > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Publicação anterior" className="btn-ghost !p-2 disabled:opacity-40"><ChevronLeft size={18} /></button>
          <div className="flex items-center gap-1.5">
            {posts.map((p, i) => <button key={p.id} type="button" onClick={() => go(i)} aria-label={`Ir para a publicação ${i + 1}`} aria-current={i === active} className={`h-2 rounded-full transition-all ${i === active ? "w-5 bg-pine" : "w-2 bg-pine/25"}`} />)}
          </div>
          <button type="button" onClick={() => go(active + 1)} disabled={active === last} aria-label="Próxima publicação" className="btn-ghost !p-2 disabled:opacity-40"><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}
