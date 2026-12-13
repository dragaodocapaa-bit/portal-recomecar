import { requireAdmin } from "@/lib/auth";
import { accentStyle } from "@/lib/utils";
import { Shell, type NavItem } from "@/components/Shell";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  const { data: ac } = await s.sb.from("app_settings").select("value").eq("key", "accent_color").maybeSingle();
  const { count: pend } = await s.sb.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendente");
  const nav: NavItem[] = [
    { href: "/admin", label: "Visão geral", icon: "dash" }, { href: "/admin/aprovacoes", label: "Aprovações", icon: "ok", badge: pend || undefined }, { href: "/admin/membros", label: "Membros", icon: "users" },
    { href: "/admin/publicacoes", label: "Publicações", icon: "news" }, { href: "/admin/avisos", label: "Avisos", icon: "ann" }, { href: "/admin/agenda", label: "Agenda", icon: "cal" },
    { href: "/admin/aniversariantes", label: "Aniversários", icon: "cake" }, { href: "/admin/ministerios", label: "Ministérios", icon: "min" }, { href: "/admin/historia", label: "Nossa história", icon: "his" }, ...(s.canFinance ? [{ href: "/admin/financeiro", label: "Financeiro", icon: "wallet" }, { href: "/admin/dizimos", label: "Dízimos", icon: "tithe" }] : []),
    { href: "/admin/arquivos", label: "Arquivos", icon: "folder" },
    { href: "/admin/relatorios", label: "Relatórios", icon: "chart" }, { href: "/admin/configuracoes", label: "Config.", icon: "set" },
  ];
  return <div style={accentStyle(ac?.value)}><Shell area="admin" nav={nav} isAdmin churchName="Recomeçar Church" user={{ id: s.user.id, name: s.profile.full_name, email: s.profile.email, avatar: s.profile.avatar_url }}>{children}</Shell></div>;
}
