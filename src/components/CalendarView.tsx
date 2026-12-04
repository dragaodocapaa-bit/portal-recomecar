"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { gcalUrl } from "@/lib/ics";
import { ChevronLeft, ChevronRight, MapPin, User, X } from "lucide-react";
import { MONTHS, brtParts, fmtTime, fmtDate } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */
export type Ev = { id: string; title: string; description: string | null; starts_at: string; ends_at: string | null; location: string | null; image_url: string | null; category: string; responsible: string | null; status: string; ministry?: string; href?: string; readonly?: boolean };
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function CalendarView({ events }: { events: Ev[] }) {
  const t = brtParts(new Date());
  const [view, setView] = useState<"mes" | "semana" | "lista" | "ano">("mes");
  const [cur, setCur] = useState({ y: t.y, m: t.m, d: t.d });
  const [sel, setSel] = useState<Ev | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const byDay = useMemo(() => { const m: Record<string, Ev[]> = {}; events.forEach((e) => (m[brtParts(e.starts_at).key] ||= []).push(e)); return m; }, [events]);
  const dim = (y: number, m: number) => new Date(y, m, 0).getDate();
  const shift = (n: number) => {
    if (view === "mes") { const d = new Date(cur.y, cur.m - 1 + n, 1); setCur({ y: d.getFullYear(), m: d.getMonth() + 1, d: 1 }); }
    else if (view === "semana") { const d = new Date(cur.y, cur.m - 1, cur.d + 7 * n); setCur({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }); }
    else setCur({ ...cur, y: cur.y + n, m: 1, d: 1 });
  };
  const Chip = ({ e }: { e: Ev }) => <button onClick={(ev) => { ev.stopPropagation(); setSel(e); }} className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium ${e.status === "cancelado" ? "bg-red-50 text-red-700 line-through" : e.readonly ? "border border-ink bg-white text-ink" : e.ministry ? "bg-ink text-white" : "bg-pine-soft text-pine-dark"}`}>{fmtTime(e.starts_at)} {e.title}</button>;
  const Info = ({ e }: { e: Ev }) => (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2"><span className="chip">{e.category}</span>{e.status === "cancelado" && <span className="chip !bg-red-100 !text-red-800">Cancelado</span>}</div>
      <p className="font-semibold text-pine">{fmtDate(e.starts_at, { weekday: "long", day: "numeric", month: "long" })} · {fmtTime(e.starts_at)}{e.ends_at ? ` às ${fmtTime(e.ends_at)}` : ""}</p>
      {e.location && <p className="flex items-center gap-1.5 text-sm"><MapPin size={15} />{e.location}</p>}{e.responsible && <p className="flex items-center gap-1.5 text-sm"><User size={15} />{e.responsible}</p>}
      {e.description && <p className="whitespace-pre-line pt-1 text-ink/75">{e.description}</p>}
      {!e.readonly && e.status !== "cancelado" && (
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap gap-2">
            <a href={`/agenda/ics?id=${e.id}`} className="btn-ghost flex-1 justify-center">Adicionar ao calendário do celular</a>
            <a href={gcalUrl({ uid: e.id, title: e.ministry ? `${e.ministry}: ${e.title}` : e.title, start: e.starts_at, end: e.ends_at, location: e.location, description: e.description })} target="_blank" rel="noopener noreferrer" className="btn-ghost flex-1 justify-center">Google Agenda</a></div>
          <p className="text-xs text-ink/50">O calendário avisa 1 dia e 1 hora antes do evento.</p></div>)}
      {e.readonly && <p className="rounded-xl bg-mist p-3 text-sm text-ink/70">Reunião de outro ministério. Aparece para você, como líder, só para evitar choque de datas. A confirmação de presença é apenas para os participantes do grupo.</p>}
      {e.href && <Link href={e.href} className="btn mt-2 w-full">Ver detalhes e confirmar presença</Link>}
    </div>);
  const title = view === "ano" ? String(cur.y) : view === "semana" ? (() => { const s = new Date(cur.y, cur.m - 1, cur.d - new Date(cur.y, cur.m - 1, cur.d).getDay()); return `Semana de ${s.getDate()} de ${MONTHS[s.getMonth()]}`; })() : `${MONTHS[cur.m - 1]} ${cur.y}`;

  const month = () => {
    const first = new Date(cur.y, cur.m - 1, 1).getDay(); const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: dim(cur.y, cur.m) }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    return (
      <div className="card overflow-hidden"><div className="grid grid-cols-7 border-b border-line bg-mist text-center text-xs font-semibold text-ink/60">{WD.map((w) => <div key={w} className="py-2">{w}</div>)}</div>
        <div className="grid grid-cols-7">{cells.map((d, i) => { const evs = d ? byDay[key(cur.y, cur.m, d)] ?? [] : []; const today = d && key(cur.y, cur.m, d) === t.key; return (
          <div key={i} {...(evs.length ? { role: "button", tabIndex: 0, "aria-label": `Dia ${d}: ${evs.length} compromisso(s). Toque para ver os detalhes`, onClick: () => setDay(key(cur.y, cur.m, d!)), onKeyDown: (ev: React.KeyboardEvent) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setDay(key(cur.y, cur.m, d!)); } } } : {})}
            className={`min-h-[4.5rem] border-b border-r border-line/70 p-1 md:min-h-28 ${!d ? "bg-mist/50" : ""} ${evs.length ? "cursor-pointer hover:bg-mist/60" : ""}`}>
            {d && <span className={`mb-1 inline-grid h-6 w-6 place-items-center rounded-full text-xs ${today ? "bg-pine font-bold text-white" : ""}`}>{d}</span>}
            <div className="hidden space-y-0.5 md:block">{evs.slice(0, 3).map((e) => <Chip key={e.id} e={e} />)}{evs.length > 3 && <p className="text-[11px] text-ink/50">+{evs.length - 3} mais</p>}</div>
            <div className="flex flex-wrap gap-1 md:hidden">{evs.map((e) => <span key={e.id} className={`h-2.5 w-2.5 rounded-full ${e.readonly ? "border-2 border-ink bg-white" : e.ministry ? "bg-ink" : "bg-pine"}`} />)}</div>
          </div>); })}</div></div>);
  };
  const week = () => {
    const s = new Date(cur.y, cur.m - 1, cur.d - new Date(cur.y, cur.m - 1, cur.d).getDay());
    return <div className="grid gap-2 md:grid-cols-7">{Array.from({ length: 7 }, (_, i) => { const d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i); const k = key(d.getFullYear(), d.getMonth() + 1, d.getDate()); const evs = byDay[k] ?? []; return (
      <div key={k} className={`card min-h-24 p-3 ${k === t.key ? "!border-pine" : ""}`}><p className="text-xs font-semibold text-ink/60">{WD[i]} · {d.getDate()}/{d.getMonth() + 1}</p><div className="mt-2 space-y-1">{evs.length ? evs.map((e) => <Chip key={e.id} e={e} />) : <p className="text-xs text-ink/40">Sem eventos</p>}</div></div>); })}</div>;
  };
  const list = () => {
    const now = Date.now(); const up = events.filter((e) => new Date(e.starts_at).getTime() >= now - 36e5);
    const show = up.length ? up : [];
    return show.length === 0 ? <div className="card p-10 text-center text-ink/60">Nenhum evento futuro cadastrado.</div> :
      <ul className="card divide-y divide-line">{show.map((e) => <li key={e.id}><button onClick={() => setSel(e)} className="flex w-full items-center gap-4 p-4 text-left hover:bg-mist">
        <div className="w-14 shrink-0 rounded-xl bg-pine-soft py-1.5 text-center text-pine-dark"><p className="font-display text-xl leading-none">{fmtDate(e.starts_at, { day: "2-digit" })}</p><p className="text-[11px] uppercase">{fmtDate(e.starts_at, { month: "short" })}</p></div>
        <div className="min-w-0"><p className={`font-semibold ${e.status === "cancelado" ? "line-through text-ink/50" : ""}`}>{e.title}</p><p className="text-sm text-ink/60">{fmtTime(e.starts_at)}{e.location ? ` · ${e.location}` : ""} · {e.category}</p></div></button></li>)}</ul>;
  };
  const year = () => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{MONTHS.map((n, mi) => { const first = new Date(cur.y, mi, 1).getDay();
    return <button key={n} onClick={() => { setCur({ y: cur.y, m: mi + 1, d: 1 }); setView("mes"); }} className="card p-3 text-left transition hover:border-pine"><p className="mb-1 font-display">{n}</p>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[10px]">{[...Array(first).fill(null), ...Array.from({ length: dim(cur.y, mi + 1) }, (_, i) => i + 1)].map((d, i) => <span key={i} className={`mx-auto grid h-5 w-5 place-items-center rounded-full ${d && byDay[key(cur.y, mi + 1, d)] ? "bg-pine font-bold text-white" : "text-ink/60"}`}>{d}</span>)}</div></button>; })}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1"><button aria-label="Anterior" onClick={() => shift(-1)} className="btn-ghost !px-2.5"><ChevronLeft size={18} /></button><button aria-label="Próximo" onClick={() => shift(1)} className="btn-ghost !px-2.5"><ChevronRight size={18} /></button>
          <h2 className="ml-2 text-xl md:text-2xl">{title}</h2></div>
        <div className="flex rounded-xl border border-line bg-white p-1 text-sm">{(["mes", "semana", "lista", "ano"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1.5 font-medium capitalize ${view === v ? "bg-pine text-white" : ""}`}>{v === "mes" ? "Mês" : v}</button>)}</div>
      </div>
      {events.some((e) => e.ministry) && <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/60">{events.some((e) => e.ministry && !e.readonly) && <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ink" />Reuniões dos seus ministérios</span>}{events.some((e) => e.readonly) && <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-white" />Reuniões de outros ministérios (só para você ver as datas)</span>}</p>}
      {view === "mes" ? month() : view === "semana" ? week() : view === "lista" ? list() : year()}
      {day && (() => {
        const list = (byDay[day] ?? []).slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at));
        return (
          <div className="fixed inset-0 z-[90] grid place-items-end bg-ink/40 p-0 sm:place-items-center sm:p-4" onClick={() => setDay(null)}>
            <div role="dialog" aria-modal className="card max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-b-none sm:rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white p-4"><h3 className="text-xl first-letter:uppercase">{fmtDate(`${day}T12:00:00-03:00`, { weekday: "long", day: "numeric", month: "long" })}</h3><button aria-label="Fechar" onClick={() => setDay(null)}><X /></button></div>
              <ul className="divide-y divide-line">{list.map((e) => (
                <li key={e.id} className="space-y-2 p-4">
                  {e.image_url && <img src={e.image_url} alt="" className="max-h-48 w-full rounded-xl object-cover" />}
                  <h4 className={`text-lg font-semibold ${e.status === "cancelado" ? "line-through text-ink/50" : ""}`}>{e.title}</h4><Info e={e} />
                </li>))}</ul>
            </div></div>);
      })()}
      {sel && (
        <div className="fixed inset-0 z-[90] grid place-items-end bg-ink/40 p-0 sm:place-items-center sm:p-4" onClick={() => setSel(null)}>
          <div role="dialog" aria-modal className="card max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-b-none sm:rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
            {sel.image_url && <img src={sel.image_url} alt={sel.title} className="max-h-60 w-full object-cover" />}
            <div className="space-y-2 p-5"><div className="flex items-start justify-between gap-3"><h3 className="text-2xl">{sel.title}</h3><button aria-label="Fechar" onClick={() => setSel(null)}><X /></button></div>
              <Info e={sel} /></div>
          </div></div>)}
    </div>
  );
}
