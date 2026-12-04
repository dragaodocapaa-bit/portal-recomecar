import type { Ev } from "@/components/CalendarView";

// Reuniões publicadas nos ministérios DE QUE A PESSOA PARTICIPA, no formato da agenda.
// (Filtra pelos ministérios do próprio usuário, então nem o administrador vê reuniões de grupos de que não faz parte.)
export async function myMinistryMeetings(sb: any, userId: string, from: string, to?: string, limit = 500): Promise<Ev[]> {
  const { data: mm } = await sb.from("ministry_members").select("ministry_id").eq("profile_id", userId);
  const ids = (mm ?? []).map((x: any) => x.ministry_id as string); if (!ids.length) return [];
  let q = sb.from("ministry_posts").select("id,title,body,event_at,location,ministry_id,ministries(name)").eq("kind", "reuniao").in("ministry_id", ids).gte("event_at", from).order("event_at").limit(limit);
  if (to) q = q.lt("event_at", to);
  const { data } = await q;
  return (data ?? []).map((p: any) => ({
    id: `m-${p.id}`, title: p.title, description: p.body, starts_at: p.event_at, ends_at: null, location: p.location, image_url: null,
    category: `Ministério · ${p.ministries?.name ?? ""}`, responsible: null, status: "confirmado", ministry: p.ministries?.name ?? "", href: `/ministerios/${p.ministry_id}/${p.id}`,
  }));
}
