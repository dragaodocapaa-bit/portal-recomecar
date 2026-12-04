import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { buildIcs } from "@/lib/ics";
import { siteUrl } from "@/lib/email";

// Baixa o evento como arquivo de calendário (.ics) para adicionar no calendário do celular, com lembretes de 1 dia e 1 hora antes.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(req: Request) {
  const { sb } = await requireUser();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const mine = id.startsWith("m-"); const uuid = mine ? id.slice(2) : id;
  if (!UUID.test(uuid)) return new NextResponse("Evento inválido.", { status: 400 });
  let item: { title: string; start: string; end: string | null; location: string | null; description: string | null; url: string } | null = null;
  if (mine) {
    const { data: p } = await sb.from("ministry_posts").select("id,title,body,event_at,location,ministry_id,ministries(name)").eq("id", uuid).eq("kind", "reuniao").maybeSingle();
    if (p) item = { title: `${(p as any).ministries?.name ?? "Ministério"}: ${p.title}`, start: p.event_at!, end: null, location: p.location, description: p.body, url: `${siteUrl()}/ministerios/${p.ministry_id}/${p.id}` };
  } else {
    const { data: e } = await sb.from("events").select("id,title,description,starts_at,ends_at,location").eq("id", uuid).maybeSingle();
    if (e) item = { title: e.title, start: e.starts_at, end: e.ends_at, location: e.location, description: e.description, url: `${siteUrl()}/agenda` };
  }
  if (!item) return new NextResponse("Evento não encontrado.", { status: 404 });
  return new NextResponse(buildIcs({ uid: uuid, ...item }), { headers: { "Content-Type": "text/calendar; charset=utf-8; method=PUBLISH", "Content-Disposition": 'inline; filename="evento.ics"', "Cache-Control": "private, no-store" } });
}
