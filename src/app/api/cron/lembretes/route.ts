import { supabaseAdmin } from "@/lib/supabase/admin";
import { allMemberAddresses, ministryAddresses } from "@/lib/audience";
import { buildMail, sendBulk, siteUrl } from "@/lib/email";
import { runChurchReminders } from "@/lib/churchMail";
import { gcalUrl } from "@/lib/ics";
import { fmtDate, fmtTime } from "@/lib/utils";

// Lembretes por e-mail (rodam 1x por dia, pelo agendador da Vercel — veja vercel.json).
// Avisam sobre eventos e reuniões que acontecem nas próximas ~30 horas. Cada item é lembrado uma única vez.
export const dynamic = "force-dynamic"; export const maxDuration = 60;
const TZ = "America/Sao_Paulo"; const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(d);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Não autorizado", { status: 401 });
  const svc = supabaseAdmin(); const now = new Date(); const lim = new Date(now.getTime() + 30 * 3600e3);
  const [{ data: evs }, { data: mps }] = await Promise.all([
    svc.from("events").select("id,title,description,starts_at,ends_at,location,category").eq("visibility", "membros").eq("status", "confirmado").gte("starts_at", now.toISOString()).lt("starts_at", lim.toISOString()),
    svc.from("ministry_posts").select("id,title,body,event_at,location,ministry_id,ministries(name)").eq("kind", "reuniao").gte("event_at", now.toISOString()).lt("event_at", lim.toISOString()),
  ]);
  const ids = [...(evs ?? []).map((e) => e.id), ...(mps ?? []).map((p) => p.id)];
  const { data: done } = ids.length ? await svc.from("email_log").select("ref_id").eq("kind", "lembrete").in("ref_id", ids) : { data: [] as { ref_id: string }[] };
  const sentIds = new Set((done ?? []).map((d) => d.ref_id));
  const when = (iso: string) => `${dayKey(new Date(iso)) === dayKey(now) ? "hoje" : "amanhã"} às ${fmtTime(iso)}`;
  const long = (iso: string) => `${fmtDate(iso, { weekday: "long", day: "2-digit", month: "long" })} às ${fmtTime(iso)}`;
  const logs: { kind: string; ref_id: string; sent_count: number }[] = []; let total = 0; let all: string[] | null = null;

  for (const e of evs ?? []) {
    if (sentIds.has(e.id)) continue; all ??= await allMemberAddresses();
    const r = await sendBulk(all, buildMail({ subject: `Lembrete: ${e.title} (${when(e.starts_at)})`, tag: `Lembrete · ${e.category}`, title: e.title, lines: [`Data: ${long(e.starts_at)}`, ...(e.location ? [`Local: ${e.location}`] : [])], body: e.description,
      cta: { label: "Abrir a agenda", url: `${siteUrl()}/agenda` }, extra: { label: "Adicionar ao Google Agenda", url: gcalUrl({ uid: e.id, title: e.title, start: e.starts_at, end: e.ends_at, location: e.location }) } }));
    if (!r.skipped) { logs.push({ kind: "lembrete", ref_id: e.id, sent_count: r.sent }); total += r.sent; }
  }
  for (const p of mps ?? []) {
    if (sentIds.has(p.id)) continue; const name = (p as any).ministries?.name ?? "Ministério";
    const r = await sendBulk(await ministryAddresses(p.ministry_id), buildMail({ subject: `Lembrete: reunião ${name} (${when(p.event_at!)})`, tag: `Lembrete · ${name}`, title: p.title, lines: [`Data: ${long(p.event_at!)}`, ...(p.location ? [`Local: ${p.location}`] : [])], body: p.body,
      cta: { label: "Ver e confirmar presença", url: `${siteUrl()}/ministerios/${p.ministry_id}/${p.id}` }, extra: { label: "Adicionar ao Google Agenda", url: gcalUrl({ uid: p.id, title: `${name}: ${p.title}`, start: p.event_at!, location: p.location }) } }));
    if (!r.skipped) { logs.push({ kind: "lembrete", ref_id: p.id, sent_count: r.sent }); total += r.sent; }
  }
  if (logs.length) await svc.from("email_log").insert(logs);
  // avisos e publicações da igreja: "novo" de itens agendados + lembretes de 1 dia e de poucas horas
  const church = await runChurchReminders(now);
  return Response.json({ ok: true, itens: logs.length + church.itens, emails: total + church.emails });
}
