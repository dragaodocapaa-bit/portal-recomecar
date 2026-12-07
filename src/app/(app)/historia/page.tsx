import { Cormorant_Garamond } from "next/font/google";
import { requireUser } from "@/lib/auth";
import { parseHistory, withDefaults } from "@/lib/history";
import { HistoryStory } from "@/components/HistoryStory";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500", "600"], style: ["normal", "italic"], variable: "--font-serif" });
export const metadata = { title: "Nossa História · Recomeçar Church" };

export default async function Page() {
  const { sb, isAdmin } = await requireUser();
  const { data } = await sb.from("app_settings").select("value").eq("key", "history_photos").maybeSingle();
  return <div className={serif.variable}><HistoryStory photos={withDefaults(parseHistory(data?.value))} isAdmin={isAdmin} /></div>;
}
