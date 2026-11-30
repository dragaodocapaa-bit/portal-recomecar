import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
export async function getSession() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: perm }, { data: fam }] = await Promise.all([
    sb.from("profiles").select("*").eq("id", user.id).single(),
    sb.from("admin_permissions").select("*").eq("user_id", user.id).maybeSingle(),
    sb.from("families").select("id,name").eq("guardian_id", user.id).maybeSingle(),
  ]);
  if (!profile) return null;
  const isAdmin = !!perm;
  // conta liberada = ativa e (admin ou aprovada pela administração)
  const approved = !!profile.active && (isAdmin || profile.status === "aprovado");
  return { sb, user, profile, approved, isAdmin, canFinance: !!perm?.can_finance, canManageAdmins: !!perm?.can_manage_admins, guardianFamily: fam as { id: string; name: string } | null };
}
// Logado, mesmo que ainda aguardando aprovação (usado só na tela /aguardando)
export async function requireSignedIn() { const s = await getSession(); if (!s) redirect("/login"); return s; }
export async function requireUser() { const s = await requireSignedIn(); if (!s.approved) redirect("/aguardando"); return s; }
export async function requireAdmin() { const s = await requireUser(); if (!s.isAdmin) redirect("/dashboard"); return s; }
export async function requireFinance() { const s = await requireAdmin(); if (!s.canFinance) redirect("/admin"); return s; }
