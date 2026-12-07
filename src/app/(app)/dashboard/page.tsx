import Link from "next/link";
import Image from "next/image";
import { myMinistryMeetings } from "@/lib/ministryEvents";
import { Users, CalendarDays, Pin } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PostCarousel } from "@/components/PostCarousel";
import { EventsCarousel } from "@/components/EventsCarousel";
import { Avatar, Empty } from "@/components/ui";
import { fmtDate, fmtTime, MONTHS, nowBrt } from "@/lib/utils";

export default async function Dashboard() {
  const { sb, profile, isAdmin } = await requireUser();
  const now = new Date().toISOString(); const m = nowBrt().m;
  const [posts, anns, evts, bd, st, welcome, meetings] = await Promise.all([
    sb.from("posts").select("*").eq("visibility", "membros").lte("published_at", now).order("featured", { ascending: false }).order("published_at", { ascending: false }).limit(9),
    sb.from("announcements").select("*").eq("visibility", "membros").lte("published_at", now).or(`expires_at.is.null,expires_at.gt.${now}`).order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(5),
    sb.from("events").select("*").eq("visibility", "membros").gte("starts_at", now).neq("status", "cancelado").order("starts_at").limit(8),
    sb.rpc("birthdays", { p_month: m }),
    sb.rpc("church_stats"),
    sb.from("app_settings").select("value").eq("key", "welcome_message").maybeSingle(),
    myMinistryMeetings(sb, profile.id, now, undefined, 8),
  ]);
  const upcoming = [...(evts.data ?? []), ...meetings].sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 8);
  const list = posts.data ?? []; const stats = st.data?.[0];
  const slides = list.map((p) => ({
    id: p.id as string, title: p.title as string, description: (p.description ?? null) as string | null, cover_url: (p.cover_url ?? null) as string | null,
    category: p.category as string, cta_url: (p.cta_url ?? null) as string | null, cta_label: (p.cta_label ?? null) as string | null,
    when: (p.event_date ? fmtDate(p.event_date + "T12:00:00-03:00", { day: "2-digit", month: "long" }) + (p.event_time ? ` · ${p.event_time.slice(0, 5)}` : "") : fmtDate(p.published_at)) as string,
  }));
  const eventSlides = upcoming.map((e) => ({
    id: e.id as string, title: e.title as string, image_url: (e.image_url ?? null) as string | null, category: (e.category ?? "Evento") as string,
    day: fmtDate(e.starts_at, { day: "2-digit" }), month: fmtDate(e.starts_at, { month: "short" }).replace(".", ""),
    weekday: fmtDate(e.starts_at, { weekday: "short" }).replace(".", ""), time: fmtTime(e.starts_at), location: (e.location ?? null) as string | null,
  }));
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm text-ink/60 first-letter:uppercase">{fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        <h1 className="mt-1 text-3xl md:text-4xl">{greet}, {profile.full_name.split(" ")[0]}.</h1>
        <p className="mt-1 max-w-xl text-ink/70">{welcome.data?.value}</p>
      </section>

      <Link href="/historia" className="group relative block overflow-hidden rounded-2xl bg-[#07070a] p-6 text-white shadow-soft md:p-8">
        <span aria-hidden className="absolute -right-10 -top-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: "radial-gradient(closest-side, rgba(255,214,150,.9), transparent)" }} />
        <div className="relative flex items-center justify-between gap-4">
          <div><Image src="/logo.png" alt="Recomeçar Church" width={925} height={341} className="mb-4 h-auto w-32 opacity-90" /><h2 className="text-2xl md:text-3xl">Nossa História</h2>
            <p className="mt-1 max-w-md text-sm text-white/65">Conheça como tudo começou, em uma conversa simples com um grande propósito.</p></div>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/30 transition group-hover:bg-white group-hover:text-black">→</span></div>
      </Link>

      <section className="grid grid-cols-2 gap-3">
        {[...(isAdmin ? [[Users, "Membros", stats?.members]] : []), [CalendarDays, "Próximos eventos", upcoming.length]].map(([I, l, v]: any) => (
          <div key={l} className="card flex items-center gap-3 p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-pine-soft text-pine"><I size={19} /></span><div><p className="font-display text-2xl leading-none">{v ?? 0}</p><p className="text-xs text-ink/60">{l}</p></div></div>))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">Últimos avisos</h2><Link href="/avisos" className="text-sm font-semibold text-pine">Ver mural</Link></div>
          {(anns.data ?? []).length === 0 ? <p className="py-6 text-center text-sm text-ink/60">Nenhum aviso no momento.</p> :
            <ul className="divide-y divide-line">{anns.data!.map((a) => (
              <li key={a.id} className="flex gap-3 py-3">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${a.priority === "urgente" ? "bg-red-600" : a.priority === "importante" ? "bg-dawn" : "bg-pine/40"}`} />
                <div className="min-w-0"><p className="flex items-center gap-1.5 font-semibold">{a.pinned && <Pin size={14} className="text-pine" />}{a.title}</p>
                  <p className="line-clamp-2 text-sm text-ink/70">{a.body}</p><p className="mt-1 text-xs text-ink/50">{fmtDate(a.published_at)} · {a.priority}</p></div>
              </li>))}</ul>}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-xl">Próximos eventos</h2>
          {eventSlides.length === 0 ? <p className="py-6 text-center text-sm text-ink/60">Nenhum evento agendado.</p> : <EventsCarousel events={eventSlides} />}
          <Link href="/agenda" className="mt-4 block text-sm font-semibold text-pine">Abrir agenda completa</Link>
        </section>
      </div>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">Aniversariantes de {MONTHS[m - 1]}</h2><Link href="/aniversariantes" className="text-sm font-semibold text-pine">Ver todos</Link></div>
        {(bd.data ?? []).length === 0 ? <p className="py-4 text-sm text-ink/60">Nenhum aniversariante neste mês.</p> :
          <div className="flex gap-4 overflow-x-auto pb-1">{bd.data!.slice(0, 12).map((b: any, i: number) => (
            <div key={i} className="flex w-24 shrink-0 flex-col items-center text-center"><Avatar src={b.avatar_url} name={b.name} size={56} /><p className="mt-2 line-clamp-2 text-sm font-medium leading-tight">{b.name.split(" ")[0]}</p><p className="text-xs text-ink/60">dia {b.day}</p></div>))}</div>}
      </section>
      <section aria-labelledby="acontece" className="space-y-3">
        <h2 id="acontece" className="text-xl md:text-2xl">Acontece na Recomeçar</h2>
        {slides.length === 0 ? <Empty title="Ainda não há publicações" hint="Assim que a liderança publicar novidades, elas aparecem aqui." /> : <PostCarousel posts={slides} />}
      </section>
    </div>
  );
}
