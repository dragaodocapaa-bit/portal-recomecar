import type { Ev } from "@/components/CalendarView";

// Reuniões de ministérios na agenda, via função do banco (ministry_agenda):
//  - participante: vê as do próprio ministério (com link para confirmar presença);
//  - líder de qualquer ministério: vê também as dos outros ministérios, só como informação (sem descrição e sem confirmar).
export async function myMinistryMeetings(sb: any, _userId: string, from: string, to?: string, limit = 500): Promise<Ev[]> {
  const { data } = await sb.rpc("ministry_agenda", { p_from: from, p_to: to ?? null });
  return ((data ?? []) as any[]).slice(0, limit).map((p) => ({
    id: `m-${p.id}`, starts_at: p.event_at as string, ends_at: null, location: p.location ?? null, image_url: null, responsible: null, status: "confirmado",
    title: p.mine ? (p.title as string) : `${p.ministry}: ${p.title}`, description: p.mine ? (p.body ?? null) : null,
    category: p.mine ? `Ministério · ${p.ministry}` : `Reunião de outro ministério · ${p.ministry}`,
    ministry: p.ministry as string, ...(p.mine ? { href: `/ministerios/${p.ministry_id}/${p.id}` } : { readonly: true }),
  }));
}
