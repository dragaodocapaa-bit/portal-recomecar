import { requireUser } from "@/lib/auth";
import { CalendarView } from "@/components/CalendarView";
export default async function Page() {
  const { sb } = await requireUser();
  const y = new Date().getFullYear();
  const { data } = await sb.from("events").select("*").eq("visibility", "membros").gte("starts_at", `${y - 1}-01-01`).lt("starts_at", `${y + 2}-01-01`).order("starts_at").limit(3000);
  return <div className="space-y-5"><h1 className="text-3xl">Agenda</h1><CalendarView events={data ?? []} /></div>;
}
