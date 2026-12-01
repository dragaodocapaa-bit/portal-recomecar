import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Clock, MapPin, User } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDate, fmtTime } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */

// Página PÚBLICA (sem login) aberta pelo link de compartilhamento de uma publicação, aviso ou evento.
type Item = { kind: "publicacao" | "aviso" | "evento"; title: string; description?: string | null; image?: string | null; category?: string; priority?: string;
  event_date?: string | null; event_time?: string | null; cta_label?: string | null; cta_url?: string | null;
  starts_at?: string; ends_at?: string | null; location?: string | null; responsible?: string | null; status?: string };
const load = cache(async (token: string): Promise<Item | null> => {
  const { data } = await supabaseServer().rpc("shared_item", { p_token: token });
  return (data as Item | null) ?? null;
});
const baseUrl = () => { const h = headers(); return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`; };
const LONG: Intl.DateTimeFormatOptions = { weekday: "long", day: "2-digit", month: "long", year: "numeric" };
const getWhen = (it: Item): { d: string; t: string } | null =>
  it.kind === "evento" && it.starts_at ? { d: fmtDate(it.starts_at, LONG), t: fmtTime(it.starts_at) + (it.ends_at ? ` às ${fmtTime(it.ends_at)}` : "") }
  : it.event_date ? { d: fmtDate(new Date(it.event_date + "T12:00:00"), LONG), t: it.event_time ?? "" } : null;
const KIND = { publicacao: "Publicação", aviso: "Aviso", evento: "Evento" } as const;

export async function generateMetadata({ params }: { params: { token: string } }): Promise<Metadata> {
  const it = await load(params.token);
  if (!it) return { title: "Recomeçar Church", robots: { index: false, follow: false } };
  const w = getWhen(it); const info = [w && `${w.d}${w.t ? ` às ${w.t}` : ""}`, it.location].filter(Boolean).join(" · ");
  const body = (it.description ?? "").replace(/\s+/g, " ").trim();
  const desc = ([info, body].filter(Boolean).join(" — ") || "Recomeçar Church").slice(0, 200);
  const img = it.image ?? "/og-recomecar.png";
  return {
    metadataBase: new URL(baseUrl()), title: `${it.title} · Recomeçar Church`, description: desc, robots: { index: false, follow: false },
    openGraph: { title: it.title, description: desc, siteName: "Recomeçar Church", type: "website", locale: "pt_BR", images: [it.image ? { url: img } : { url: img, width: 1200, height: 630, alt: "Recomeçar Church" }] },
    twitter: { card: "summary_large_image", title: it.title, description: desc, images: [img] },
  };
}

export default async function Page({ params }: { params: { token: string } }) {
  const it = await load(params.token); if (!it) notFound();
  const when = getWhen(it);
  return (
    <main className="min-h-screen bg-mist px-4 py-8">
      <div className="mx-auto max-w-xl space-y-5">
        <Link href="/login" aria-label="Recomeçar Church" className="block"><Image src="/logo-dark.png" alt="Recomeçar Church" width={925} height={341} priority className="mx-auto h-auto w-40" /></Link>
        <article className="card overflow-hidden">
          {it.image && <img src={it.image} alt="" className="max-h-96 w-full object-cover" />}
          <div className="space-y-4 p-5 sm:p-6">
            <p className="flex flex-wrap gap-2"><span className="chip">{KIND[it.kind]}</span>{it.category && <span className="chip">{it.category}</span>}
              {it.priority && it.priority !== "normal" && <span className="chip">{it.priority === "urgente" ? "Urgente" : "Importante"}</span>}
              {it.status === "cancelado" && <span className="chip !bg-red-100 !text-red-800">Cancelado</span>}</p>
            <h1 className="text-3xl leading-tight">{it.title}</h1>
            {(when || it.location || it.responsible) && <ul className="space-y-2 rounded-xl bg-pine-soft p-4 text-sm">
              {when && <li className="flex items-center gap-2"><CalendarDays size={16} className="shrink-0" /><span className="capitalize">{when.d}</span></li>}
              {when?.t && <li className="flex items-center gap-2"><Clock size={16} className="shrink-0" />{when.t}</li>}
              {it.location && <li className="flex items-center gap-2"><MapPin size={16} className="shrink-0" />{it.location}</li>}
              {it.responsible && <li className="flex items-center gap-2"><User size={16} className="shrink-0" />{it.responsible}</li>}</ul>}
            {it.description && <p className="whitespace-pre-line text-ink/80">{it.description}</p>}
            {it.cta_url && /^https?:\/\//i.test(it.cta_url) && <a href={it.cta_url} target="_blank" rel="noopener noreferrer" className="btn w-full">{it.cta_label || "Saiba mais"}</a>}
          </div>
        </article>
        <p className="text-center text-sm text-ink/60">Recomeçar Church · <Link href="/login" className="font-semibold text-pine">Entrar no portal</Link></p>
      </div>
    </main>);
}
