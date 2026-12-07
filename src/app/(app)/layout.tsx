import { requireUser } from "@/lib/auth";
import { accentStyle } from "@/lib/utils";
import { Shell, type NavItem } from "@/components/Shell";
import { WelcomeIntro } from "@/components/WelcomeIntro";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  const { data: rows } = await s.sb.from("app_settings").select("key,value");
  const get = (k: string) => rows?.find((r) => r.key === k)?.value;
  const set = { value: get("church_name") };
  const { count: minCount } = await s.sb.from("ministry_members").select("ministry_id", { count: "exact", head: true }).eq("profile_id", s.user.id);
  const nav: NavItem[] = [
    { href: "/dashboard", label: "Início", icon: "home" },
    { href: "/agenda", label: "Agenda", icon: "cal" },
    { href: "/avisos", label: "Avisos", icon: "ann" },
    { href: "/historia", label: "Nossa história", icon: "his" },
    ...((minCount ?? 0) > 0 || s.isAdmin ? [{ href: "/ministerios", label: "Ministérios", icon: "min" }] : []),
    { href: "/aniversariantes", label: "Aniversários", icon: "cake" },
    { href: "/perfil", label: "Perfil", icon: "user" },
  ];
  return <div style={accentStyle(get("accent_color"))}><Shell area="member" nav={nav} isAdmin={s.isAdmin} churchName={set?.value ?? "Recomeçar Church"} user={{ id: s.user.id, name: s.profile.full_name, email: s.profile.email, avatar: s.profile.avatar_url }}>{children}</Shell><WelcomeIntro name={s.profile.full_name.split(" ")[0]} /></div>;
}
