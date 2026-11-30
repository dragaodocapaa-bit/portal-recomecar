"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
/* eslint-disable @next/next/no-img-element */

export type CarouselEvent = {
  id: string; title: string; image_url: string | null; category: string;
  day: string; month: string; weekday: string; time: string; location: string | null;
};

export function EventsCarousel({ events }: { events: CarouselEvent[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const last = events.length - 1;

  function go(n: number) {
    const el = ref.current; if (!el) return;
    const i = Math.max(0, Math.min(n, last));
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }
  function onScroll() {
    const el = ref.current; if (!el || !el.clientWidth) return;
    setActive(Math.max(0, Math.min(Math.round(el.scrollLeft / el.clientWidth), last)));
  }

  return (
    <div role="region" aria-roledescription="carrossel" aria-label="Próximos eventos" className="space-y-3">
      <ul ref={ref} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {events.map((e, i) => (
          <li key={e.id} aria-roledescription="slide" aria-label={`${i + 1} de ${events.length}`} className="w-full shrink-0 snap-start">
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="bg-pine-soft">
                {e.image_url
                  ? <img src={e.image_url} alt={e.title} loading="lazy" className="mx-auto max-h-56 w-full object-contain" />
                  : <div className="grid h-32 place-items-center text-center text-pine-dark"><div><p className="font-display text-4xl leading-none">{e.day}</p><p className="mt-1 text-xs uppercase tracking-wide">{e.month}</p></div></div>}
              </div>
              <div className="space-y-1 p-3">
                <div className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><p className="text-xs font-semibold text-pine">{e.weekday}, {e.day} {e.month} · {e.time}</p></div>
                <p className="font-semibold leading-snug">{e.title}</p>
                {e.location && <p className="flex items-center gap-1 text-xs text-ink/60"><MapPin size={13} className="shrink-0" /><span className="truncate">{e.location}</span></p>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {events.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Evento anterior" className="btn-ghost !p-2 disabled:opacity-40"><ChevronLeft size={18} /></button>
          <div className="flex items-center gap-1.5">
            {events.map((e, i) => <button key={e.id} type="button" onClick={() => go(i)} aria-label={`Ir para o evento ${i + 1}`} aria-current={i === active} className={`h-2 rounded-full transition-all ${i === active ? "w-5 bg-pine" : "w-2 bg-pine/25"}`} />)}
          </div>
          <button type="button" onClick={() => go(active + 1)} disabled={active === last} aria-label="Próximo evento" className="btn-ghost !p-2 disabled:opacity-40"><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}
