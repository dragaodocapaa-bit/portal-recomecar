// SOMENTE SERVIDOR. E-mails de avisos e publicações PARA TODA A IGREJA (os de ministério têm o envio próprio).
//  - "novo": enviado na hora em que o admin publica (ou quando chega a hora de uma publicação agendada).
//  - "lembrete": ~1 dia antes (janela de 30 h) · "lembrete_horas": poucas horas antes (janela de 4 h).
// Cada envio é registrado em email_log (kind + id), então nada é enviado duas vezes.
import { supabaseAdmin } from "@/lib/supabase/admin";
import { allMemberAddresses } from "@/lib/audience";
import { buildMail, sendBulk, siteUrl, type Mail } from "@/lib/email";
import { gcalUrl } from "@/lib/ics";
import { fmtDate, fmtTime } from "@/lib/utils";

export type Table = "announcements" | "posts";
type Stage = "novo" | "lembrete" | "lembrete_horas";
type Item = { table: Table; id: string; title: string; text: string | null; category: string; urgent: boolean; eventAt: string | null; dateOnly: boolean; ctaLabel: string | null; ctaUrl: string | null };

export const DAY_WINDOW_H = 30; export const HOURS_WINDOW_H = 4;
const TZ = "America/Sao_Paulo"; const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(d);
const long = (iso: string, dateOnly: boolean) => `${fmtDate(iso, { weekday: "long", day: "2-digit", month: "long" })}${dateOnly ? "" : ` às ${fmtTime(iso)}`}`;

const A_COLS = "id,title,body,category,priority,published_at,expires_at,event_at,visibility,notify_email";
const P_COLS = "id,title,description,category,event_date,event_time,cta_label,cta_url,published_at,visibility,notify_email";

function toItem(table: Table, r: any): Item {
  if (table === "announcements") return { table, id: r.id, title: r.title, text: r.body, category: r.category, urgent: r.priority === "urgente", eventAt: r.event_at ?? null, dateOnly: false, ctaLabel: null, ctaUrl: null };
  // publicação: data (e horário opcional) do evento, em horário de Brasília. Sem horário → lembrete só por dia (referência 09h).
  const eventAt = r.event_date ? new Date(`${r.event_date}T${(r.event_time ? String(r.event_time).slice(0, 5) : "09:00")}:00-03:00`).toISOString() : null;
  return { table, id: r.id, title: r.title, text: r.description, category: r.category, urgent: false, eventAt, dateOnly: !r.event_time, ctaLabel: r.cta_label, ctaUrl: r.cta_url };
}

function mailFor(it: Item, stage: Stage, now = new Date()): Mail {
  const isAviso = it.table === "announcements"; const link = `${siteUrl()}${isAviso ? "/avisos" : "/dashboard"}`;
  const lines = it.eventAt ? [`Data: ${long(it.eventAt, it.dateOnly)}`] : [];
  const gcal = it.eventAt && !it.dateOnly ? { label: "Adicionar ao Google Agenda", url: gcalUrl({ uid: it.id, title: it.title, start: it.eventAt }) } : undefined;
  const extra = !isAviso && it.ctaUrl ? { label: it.ctaLabel || "Saiba mais", url: it.ctaUrl } : gcal;
  if (stage === "novo") return buildMail({
    subject: isAviso ? `${it.urgent ? "Aviso urgente" : "Novo aviso"}: ${it.title}` : `Acontece na Recomeçar: ${it.title}`,
    tag: isAviso ? `${it.urgent ? "Aviso urgente" : "Aviso"} · ${it.category}` : `Publicação · ${it.category}`, title: it.title, lines, body: it.text,
    cta: { label: isAviso ? "Ler no portal" : "Ver no portal", url: link }, extra });
  const today = it.eventAt && dayKey(new Date(it.eventAt)) === dayKey(now);
  const when = it.eventAt ? `${today ? "hoje" : "amanhã"}${it.dateOnly ? "" : ` às ${fmtTime(it.eventAt)}`}` : "";
  return buildMail({ subject: `${stage === "lembrete_horas" ? "Daqui a pouco" : "Lembrete"}: ${it.title} (${when})`, tag: `${stage === "lembrete_horas" ? "Daqui a pouco" : "Lembrete"} · ${it.category}`, title: it.title, lines, body: it.text,
    cta: { label: "Ver no portal", url: link }, extra });
}

// Envia para todos os membros e registra. Só registra se realmente enviou (sem Brevo configurada, tenta de novo depois).
async function deliver(it: Item, stage: Stage, addrs: () => Promise<string[]>, also: Stage[] = []): Promise<number> {
  const r = await sendBulk(await addrs(), mailFor(it, stage));
  if (r.skipped) { console.warn(r.skipped); return -1; }
  await supabaseAdmin().from("email_log").upsert([stage, ...also].map((kind) => ({ kind, ref_id: it.id, sent_count: kind === stage ? r.sent : 0 })), { onConflict: "kind,ref_id", ignoreDuplicates: true });
  return r.sent;
}
const cache = () => { let c: Promise<string[]> | null = null; return () => (c ??= allMemberAddresses()); };
const valid = (r: any, now: Date) => r.notify_email && r.visibility === "membros" && new Date(r.published_at) <= now && !(r.expires_at && new Date(r.expires_at) <= now);

// Chamado logo depois de o admin salvar. Envia o "novo" se estiver marcado, já publicado e ainda não enviado.
// Publicação agendada para o futuro NÃO envia agora: o agendador (cron) envia quando chegar a hora.
export async function notifyNewIfDue(table: Table, id: string): Promise<void> {
  try {
    const svc = supabaseAdmin(); const now = new Date();
    const { data: r } = await svc.from(table).select(table === "announcements" ? A_COLS : P_COLS).eq("id", id).maybeSingle();
    if (!r || !valid(r, now)) return;
    const { data: done } = await svc.from("email_log").select("ref_id").eq("kind", "novo").eq("ref_id", id).maybeSingle();
    if (done) return;
    await deliver(toItem(table, r), "novo", cache());
  } catch (e) { console.error("email:", e); }
}

// Roda dentro do cron: (1) "novo" de itens agendados que acabaram de ser publicados; (2) lembretes de 1 dia e de poucas horas.
export async function runChurchReminders(now = new Date()): Promise<{ itens: number; emails: number }> {
  const svc = supabaseAdmin(); const nowIso = now.toISOString(); const addrs = cache();
  const since = new Date(now.getTime() - 3 * 864e5).toISOString(); const lim = new Date(now.getTime() + DAY_WINDOW_H * 3600e3);
  const d0 = dayKey(now), d2 = dayKey(new Date(now.getTime() + 48 * 3600e3));
  const base = (t: Table) => svc.from(t).select(t === "announcements" ? A_COLS : P_COLS).eq("notify_email", true).eq("visibility", "membros").lte("published_at", nowIso);
  const [aNew, pNew, aRem, pRem] = await Promise.all([
    base("announcements").gte("published_at", since).limit(50), base("posts").gte("published_at", since).limit(50),
    base("announcements").gte("event_at", nowIso).lt("event_at", lim.toISOString()).limit(100), base("posts").gte("event_date", d0).lte("event_date", d2).limit(100),
  ]);
  const rows = new Map<string, { table: Table; r: any }>(); const add = (t: Table, d: any[] | null) => (d ?? []).forEach((r) => rows.set(r.id, { table: t, r }));
  add("announcements", aNew.data); add("posts", pNew.data); add("announcements", aRem.data); add("posts", pRem.data);
  if (!rows.size) return { itens: 0, emails: 0 };
  const { data: logs } = await svc.from("email_log").select("kind,ref_id").in("ref_id", [...rows.keys()]).in("kind", ["novo", "lembrete", "lembrete_horas"]);
  const has = new Set((logs ?? []).map((l) => `${l.kind}:${l.ref_id}`)); let itens = 0, emails = 0;
  for (const { table, r } of rows.values()) {
    if (!valid(r, now)) continue; const it = toItem(table, r); let sentNow = false;
    if (!has.has(`novo:${it.id}`) && new Date(r.published_at) >= new Date(since)) { const n = await deliver(it, "novo", addrs); if (n >= 0) { itens++; emails += n; sentNow = true; } }
    if (sentNow || !it.eventAt) continue;
    const left = new Date(it.eventAt).getTime() - now.getTime(); if (left <= 0 || left > DAY_WINDOW_H * 3600e3) continue;
    if (left <= HOURS_WINDOW_H * 3600e3 && !it.dateOnly) {
      if (!has.has(`lembrete_horas:${it.id}`)) { const n = await deliver(it, "lembrete_horas", addrs, ["lembrete"]); if (n >= 0) { itens++; emails += n; } }
    } else if (!has.has(`lembrete:${it.id}`)) { const n = await deliver(it, "lembrete", addrs); if (n >= 0) { itens++; emails += n; } }
  }
  return { itens, emails };
}
