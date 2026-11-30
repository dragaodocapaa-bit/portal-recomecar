import { requireUser } from "@/lib/auth";
import { accentStyle } from "@/lib/utils";
import Link from "next/link";
import { Shell, type NavItem } from "@/components/Shell";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  const { data: rows } = await s.sb.from("app_settings").select("key,value");
  const get = (k: string) => rows?.find((r) => r.key === k)?.value;
  const set = { value: get("church_name") };
  const { count: pendingReq } = s.guardianFamily
    ? await s.sb.from("family_join_requests").select("id", { count: "exact", head: true }).eq("family_id", s.guardianFamily.id).eq("status", "pendente").eq("requester_confirmed", true)
    : { count: 0 };
  const nav: NavItem[] = [
    { href: "/dashboard", label: "Início", icon: "home" },
    { href: "/agenda", label: "Agenda", icon: "cal" },
    { href: "/avisos", label: "Avisos", icon: "ann" },
    { href: "/aniversariantes", label: "Aniversários", icon: "cake" },
    { href: "/familia", label: "Família", icon: "fam", badge: pendingReq || undefined },
    { href: "/perfil", label: "Perfil", icon: "user" },
  ];
  return <div style={accentStyle(get("accent_color"))}><Shell area="member" nav={nav} isAdmin={s.isAdmin} churchName={set?.value ?? "Recomeçar Church"} user={{ id: s.user.id, name: s.profile.full_name, email: s.profile.email, avatar: s.profile.avatar_url }}>{!!pendingReq && <Link href="/familia" className="mb-5 block rounded-xl border border-line bg-white p-4 text-sm font-semibold shadow-soft">{pendingReq === 1 ? "1 pessoa pediu para entrar na sua família." : `${pendingReq} pessoas pediram para entrar na sua família.`} Toque para aprovar ou recusar.</Link>}{children}</Shell></div>;
}
