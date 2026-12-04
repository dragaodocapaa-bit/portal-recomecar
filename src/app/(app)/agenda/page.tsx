import { requireUser } from "@/lib/auth";
import { CalendarView } from "@/components/CalendarView";
import { myMinistryMeetings } from "@/lib/ministryEvents";
export default async function Page() {
  const { sb, user } = await requireUser();
  const y = new Date().getFullYear();
  const from = `${y - 1}-01-01`; const to = `${y + 2}-01-01`;
  const [{ data }, meetings] = await Promise.all([
    sb.from("events").select("*").eq("visibility", "membros").gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(3000),
    myMinistryMeetings(sb, user.id, from, to),
  ]);
  const all = [...(data ?? []), ...meetings].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return <div className="space-y-5"><h1 className="text-3xl">Agenda</h1><CalendarView events={all} /></div>;
}
