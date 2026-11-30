"use server";
import { revalidatePath } from "next/cache";
import { getSession, requireAdmin, requireFinance, requireUser } from "@/lib/auth";
import { uploadImage } from "@/lib/upload";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { brtToIso } from "@/lib/utils";

type R = { error?: string; redirect?: string; ok?: boolean };
const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const nz = (v: string) => (v === "" ? null : v);
const file = (fd: FormData, k: string) => { const f = fd.get(k); return f instanceof File && f.size > 0 ? f : null; };
const fail = (e: unknown): R => ({ error: e instanceof Error && !e.message.startsWith("NEXT_") ? e.message : "Não foi possível concluir a ação." });
const guard = async (fn: () => Promise<R | void>): Promise<R> => {
  try { return (await fn()) ?? { ok: true }; } catch (e: any) { if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e; return fail(e); }
};
const dbErr = (error: { message: string } | null, msg = "Você não tem permissão ou os dados são inválidos.") => { if (error) throw new Error(msg); };

// ---------- PERFIL ----------
export async function updateProfile(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireUser();
  const patch: Record<string, unknown> = { full_name: s(fd, "full_name"), phone: nz(s(fd, "phone")), birth_date: nz(s(fd, "birth_date")), address: nz(s(fd, "address")), cep: nz(s(fd, "cep")), city: nz(s(fd, "city")), state: nz(s(fd, "state").toUpperCase()), show_birthday: fd.get("show_birthday") === "on" };
  if ((patch.full_name as string).length < 3) throw new Error("Informe seu nome completo.");
  const f = file(fd, "avatar"); if (f) patch.avatar_url = await uploadImage(sb, f, user.id, "avatars");
  const { error } = await sb.from("profiles").update(patch).eq("id", user.id); dbErr(error);
  revalidatePath("/", "layout");
}); }
export async function changePassword(fd: FormData) { return guard(async () => {
  const { sb } = await requireUser(); const p = s(fd, "p");
  if (p.length < 8) throw new Error("A senha precisa ter ao menos 8 caracteres."); if (p !== s(fd, "c")) throw new Error("As senhas não coincidem.");
  const { error } = await sb.auth.updateUser({ password: p }); if (error) throw new Error("Não foi possível alterar a senha. Entre novamente e tente de novo.");
}); }

// ---------- FAMÍLIA ----------
const REL = ["Pai", "Mãe", "Filho", "Filha", "Cônjuge", "Outro"];
export async function createFamily(fd: FormData) { return guard(async () => {
  const { sb, user, profile, guardianFamily } = await requireUser(); if (guardianFamily) throw new Error("Você já é responsável por uma família.");
  const { data: already } = await sb.from("family_members").select("id").eq("profile_id", user.id).limit(1); if (already?.length) throw new Error("Você já faz parte de uma família.");
  const name = s(fd, "name"); if (name.length < 2) throw new Error("Informe o nome da família.");
  const { data: fam, error } = await sb.from("families").insert({ name, guardian_id: user.id, phone: nz(s(fd, "phone")) ?? profile.phone, address: nz(s(fd, "address")) ?? profile.address }).select("id").single(); dbErr(error);
  const { error: e2 } = await sb.from("family_members").insert({ family_id: fam!.id, profile_id: user.id, full_name: profile.full_name, birth_date: profile.birth_date, relationship: "Responsável", phone: profile.phone, email: profile.email }); dbErr(e2);
  revalidatePath("/familia");
}); }
export async function updateFamily(fd: FormData) { return guard(async () => {
  const { sb } = await requireUser(); const id = s(fd, "id");
  const { error } = await sb.from("families").update({ name: s(fd, "name"), phone: nz(s(fd, "phone")), address: nz(s(fd, "address")) }).eq("id", id); dbErr(error);
  revalidatePath("/familia"); revalidatePath("/admin/familias");
}); }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function addFamilyMember(fd: FormData) { return guard(async () => {
  const { sb, user, isAdmin } = await requireUser(); const rel = s(fd, "relationship"); if (!REL.includes(rel)) throw new Error("Escolha o grau de parentesco.");
  const name = s(fd, "full_name"); if (name.length < 2) throw new Error("Informe o nome do integrante.");
  const familyId = s(fd, "family_id"); const isChild = fd.get("is_child") === "on";
  const { data: fam } = await sb.from("families").select("id,guardian_id").eq("id", familyId).maybeSingle();
  if (!fam || (fam.guardian_id !== user.id && !isAdmin)) throw new Error("Você não tem permissão para adicionar integrantes nesta família.");
  if (isChild) { // criança: sem e-mail nem senha, apenas identificada como criança
    const { error } = await sb.from("family_members").insert({ family_id: familyId, full_name: name, birth_date: nz(s(fd, "birth_date")), relationship: rel, phone: nz(s(fd, "phone")), email: null, is_child: true }); dbErr(error);
    revalidatePath("/familia"); revalidatePath("/admin/familias"); return;
  }
  const email = s(fd, "email").toLowerCase(); const password = s(fd, "password");
  if (!EMAIL.test(email)) throw new Error("Informe um e-mail válido para o integrante."); if (password.length < 8) throw new Error("A senha do integrante precisa ter ao menos 8 caracteres.");
  const adm = supabaseAdmin();
  const { data: g } = await adm.auth.admin.getUserById(fam.guardian_id);
  const { data: created, error } = await adm.auth.admin.createUser({
    email, password, email_confirm: !!g?.user?.email_confirmed_at, // só confirmado se o responsável já confirmou o dele
    user_metadata: { full_name: name, birth_date: s(fd, "birth_date"), phone: s(fd, "phone") },
    app_metadata: { sponsor_id: fam.guardian_id, family_id: familyId, relationship: rel },
  });
  if (error || !created?.user) throw new Error(/regist|exist|already/i.test(error?.message ?? "") ? "Já existe uma conta com este e-mail." : "Não foi possível criar a conta do integrante.");
  const { data: link } = await adm.from("family_members").select("id").eq("profile_id", created.user.id).eq("family_id", familyId).maybeSingle();
  if (!link) { await adm.auth.admin.deleteUser(created.user.id); throw new Error("Não foi possível vincular o integrante à família."); }
  revalidatePath("/familia"); revalidatePath("/admin/familias"); revalidatePath("/admin/aprovacoes");
}); }
export async function updateFamilyMember(fd: FormData) { return guard(async () => {
  const { sb } = await requireUser();
  const { error } = await sb.from("family_members").update({ full_name: s(fd, "full_name"), birth_date: nz(s(fd, "birth_date")), relationship: s(fd, "relationship"), phone: nz(s(fd, "phone")), email: nz(s(fd, "email").toLowerCase()), show_birthday: fd.get("show_birthday") === "on" }).eq("id", s(fd, "id")); dbErr(error);
  revalidatePath("/familia"); revalidatePath("/admin/familias");
}); }
export async function removeFamilyMember(id: string) { return guard(async () => {
  const { sb } = await requireUser();
  const { data: m } = await sb.from("family_members").select("relationship").eq("id", id).maybeSingle();
  if (m?.relationship === "Responsável") throw new Error("O responsável não pode ser removido. Altere o responsável antes.");
  const { error } = await sb.from("family_members").delete().eq("id", id); dbErr(error);
  revalidatePath("/familia"); revalidatePath("/admin/familias");
}); }
export async function changeGuardian(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const fid = s(fd, "family_id"); const memberId = s(fd, "member_id");
  const { data: m } = await sb.from("family_members").select("profile_id,family_id").eq("id", memberId).single();
  if (!m?.profile_id || m.family_id !== fid) throw new Error("O novo responsável precisa ter conta vinculada à família.");
  const { data: other } = await sb.from("families").select("id").eq("guardian_id", m.profile_id).neq("id", fid).maybeSingle();
  if (other) throw new Error("Essa pessoa já é responsável por outra família.");
  const { data: oldF } = await sb.from("families").select("guardian_id").eq("id", fid).single();
  const { error } = await sb.from("families").update({ guardian_id: m.profile_id }).eq("id", fid); dbErr(error);
  await sb.from("family_members").update({ relationship: "Outro" }).eq("family_id", fid).eq("profile_id", oldF!.guardian_id);
  await sb.from("family_members").update({ relationship: "Responsável" }).eq("id", memberId);
  revalidatePath("/admin/familias");
}); }
export async function deleteFamily(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("families").delete().eq("id", id); dbErr(error); revalidatePath("/admin/familias"); return { redirect: "/admin/familias" }; }); }

// ---------- CADASTRO COM FAMÍLIA (público) ----------
type RegMember = { full_name: string; birth_date: string; relationship: string; phone: string; email: string; password: string; is_child: boolean };
export type RegInput = { origin: string; guardian: { full_name: string; email: string; password: string; birth_date: string; phone: string; address: string; cep: string; city: string; state: string; avatar_url: string }; family: { name: string; phone: string; address: string }; members: RegMember[] };
export async function registerAccount(input: RegInput): Promise<{ error?: string; ok?: boolean; signedIn?: boolean; warnings?: string[] }> {
  try {
    const g = input.guardian; const lim = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
    if (lim(g.full_name, 150).length < 3 || !EMAIL.test(lim(g.email, 200)) || String(g.password ?? "").length < 8) throw new Error("Confira nome, e-mail e senha (mínimo 8 caracteres).");
    if (lim(input.family.name, 120).length < 2) throw new Error("Informe o nome da família.");
    const members = (input.members ?? []).filter((m) => lim(m.full_name, 150)).slice(0, 12);
    const seen = new Set<string>([g.email.trim().toLowerCase()]);
    for (const m of members) {
      if (!REL.includes(m.relationship)) throw new Error(`Escolha o parentesco de ${m.full_name}.`);
      if (m.is_child) continue;
      const e = lim(m.email, 200).toLowerCase();
      if (!EMAIL.test(e)) throw new Error(`Informe o e-mail de ${m.full_name} (ou marque como criança).`);
      if (String(m.password ?? "").length < 8) throw new Error(`A senha de ${m.full_name} precisa ter ao menos 8 caracteres.`);
      if (seen.has(e)) throw new Error("Há e-mails repetidos entre os integrantes.");
      seen.add(e);
    }
    const children = members.filter((m) => m.is_child).map((m) => ({ full_name: lim(m.full_name, 150), birth_date: m.birth_date, relationship: m.relationship, phone: "", email: "", is_child: true }));
    const { data, error } = await supabaseServer().auth.signUp({ email: g.email.trim(), password: g.password, options: { emailRedirectTo: `${input.origin}/auth/callback`, data: {
      full_name: lim(g.full_name, 150), birth_date: g.birth_date, phone: g.phone, address: g.address, cep: g.cep, city: g.city, state: g.state, avatar_url: g.avatar_url,
      family: { name: lim(input.family.name, 120), phone: input.family.phone || g.phone, address: input.family.address || g.address, guardian_name: g.full_name, members: children } } } });
    if (error) throw new Error(error.message.includes("registered") ? "Este e-mail já está cadastrado." : "Não foi possível criar a conta. Confira os dados.");
    const u = data.user; if (!u || (u.identities && u.identities.length === 0)) throw new Error("Este e-mail já está cadastrado.");
    const warnings: string[] = []; const accounts = members.filter((m) => !m.is_child);
    if (accounts.length) {
      const adm = supabaseAdmin(); const { data: fam } = await adm.from("families").select("id").eq("guardian_id", u.id).maybeSingle();
      for (const m of accounts) {
        const email = lim(m.email, 200).toLowerCase();
        const { data: c, error: e } = fam ? await adm.auth.admin.createUser({ email, password: m.password, email_confirm: !!u.email_confirmed_at,
          user_metadata: { full_name: lim(m.full_name, 150), birth_date: m.birth_date, phone: lim(m.phone, 30) }, app_metadata: { sponsor_id: u.id, family_id: fam.id, relationship: m.relationship } })
          : { data: null, error: { message: "família não criada" } };
        if (e || !c?.user) { warnings.push(`${m.full_name}: ${/regist|exist|already/i.test(e?.message ?? "") ? "já existe conta com este e-mail" : "não foi possível criar a conta"}. Adicione depois em Família.`); continue; }
        const { data: link } = await adm.from("family_members").select("id").eq("profile_id", c.user.id).maybeSingle();
        if (!link) { await adm.auth.admin.deleteUser(c.user.id); warnings.push(`${m.full_name}: não foi possível vincular à família. Adicione depois em Família.`); }
      }
    }
    return { ok: true, signedIn: !!data.session, warnings };
  } catch (e: any) { return { error: e instanceof Error ? e.message : "Não foi possível concluir o cadastro." }; }
}

// ---------- PEDIDOS DE ENTRADA NA FAMÍLIA ----------
type Rpc = { ok: boolean; error?: string; family_name?: string };
const rpcOk = (data: unknown, error: { message: string } | null) => { dbErr(error); const r = data as Rpc | null; if (!r?.ok) throw new Error(r?.error ?? "Não foi possível concluir a ação."); return r; };
export async function requestJoinFamily(fd: FormData) { return guard(async () => {
  const { sb } = await requireUser(); const code = s(fd, "code"); if (code.length < 6) throw new Error("Informe o código da família.");
  const { data, error } = await sb.rpc("request_join_family", { p_code: code, p_relationship: s(fd, "relationship") });
  rpcOk(data, error); revalidatePath("/familia");
}); }
export async function cancelJoinRequest(id: string) { return guard(async () => {
  const { sb } = await requireUser(); const { data, error } = await sb.rpc("cancel_join_request", { p_id: id }); rpcOk(data, error); revalidatePath("/familia");
}); }
export async function respondJoinInvite(id: string, accept: boolean) { return guard(async () => {
  const { sb } = await requireUser(); const { data, error } = await sb.rpc("respond_join_invite", { p_id: id, p_accept: accept }); rpcOk(data, error); revalidatePath("/familia");
}); }
export async function decideJoinRequest(id: string, approve: boolean) { return guard(async () => {
  const { sb } = await requireUser(); const { data, error } = await sb.rpc("decide_join_request", { p_id: id, p_approve: approve }); rpcOk(data, error);
  revalidatePath("/familia"); revalidatePath("/", "layout");
}); }
export async function regenerateJoinCode(familyId: string) { return guard(async () => {
  const { sb } = await requireUser(); const { error } = await sb.rpc("regenerate_join_code", { p_family: familyId }); dbErr(error); revalidatePath("/familia");
}); }

// ---------- APROVAÇÃO DE CONTAS (ADMIN) ----------
export async function setAccountStatus(id: string, status: "aprovado" | "recusado") { return guard(async () => {
  const { sb, user } = await requireAdmin(); if (id === user.id) throw new Error("Você não pode alterar a própria conta.");
  const { data, error } = await sb.rpc("admin_set_profile_status", { p_id: id, p_status: status }); rpcOk(data, error);
  revalidatePath("/admin/aprovacoes"); revalidatePath("/admin/membros"); revalidatePath("/admin");
}); }

// ---------- PUBLICAÇÕES ----------
export async function savePost(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "id");
  if (!s(fd, "title")) throw new Error("Informe o título.");
  const row: Record<string, unknown> = { title: s(fd, "title"), description: nz(s(fd, "description")), category: s(fd, "category") || "Geral", event_date: nz(s(fd, "event_date")), event_time: nz(s(fd, "event_time")), cta_label: nz(s(fd, "cta_label")), cta_url: nz(s(fd, "cta_url")), featured: fd.get("featured") === "on", published_at: s(fd, "published_at") ? brtToIso(s(fd, "published_at")) : new Date().toISOString() };
  const url = row.cta_url as string | null; if (url && !/^https?:\/\//i.test(url)) throw new Error("O link do botão deve começar com http:// ou https://");
  const img = await uploadImage(sb, file(fd, "cover"), "posts"); if (img) row.cover_url = img;
  const { error } = id ? await sb.from("posts").update(row).eq("id", id) : await sb.from("posts").insert({ ...row, created_by: user.id }); dbErr(error);
  revalidatePath("/dashboard"); revalidatePath("/admin/publicacoes"); return { redirect: "/admin/publicacoes" };
}); }
export async function deletePost(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("posts").delete().eq("id", id); dbErr(error); revalidatePath("/dashboard"); revalidatePath("/admin/publicacoes"); }); }

// ---------- AVISOS ----------
export async function saveAnnouncement(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "id"); if (!s(fd, "title")) throw new Error("Informe o título.");
  const row: Record<string, unknown> = { title: s(fd, "title"), body: nz(s(fd, "body")), category: s(fd, "category") || "Geral", priority: s(fd, "priority") || "normal", pinned: fd.get("pinned") === "on", published_at: s(fd, "published_at") ? brtToIso(s(fd, "published_at")) : new Date().toISOString(), expires_at: s(fd, "expires_at") ? brtToIso(s(fd, "expires_at")) : null };
  const img = await uploadImage(sb, file(fd, "image"), "avisos"); if (img) row.image_url = img;
  const { error } = id ? await sb.from("announcements").update(row).eq("id", id) : await sb.from("announcements").insert({ ...row, created_by: user.id }); dbErr(error);
  revalidatePath("/dashboard"); revalidatePath("/avisos"); revalidatePath("/admin/avisos"); return { redirect: "/admin/avisos" };
}); }
export async function deleteAnnouncement(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("announcements").delete().eq("id", id); dbErr(error); revalidatePath("/avisos"); revalidatePath("/admin/avisos"); }); }

// ---------- EVENTOS ----------
export async function saveEvent(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "id"); if (!s(fd, "title") || !s(fd, "starts_at")) throw new Error("Informe título e data de início.");
  const starts = brtToIso(s(fd, "starts_at")); const ends = s(fd, "ends_at") ? brtToIso(s(fd, "ends_at")) : null;
  if (ends && ends < starts) throw new Error("O término deve ser depois do início.");
  const row: Record<string, unknown> = { title: s(fd, "title"), description: nz(s(fd, "description")), starts_at: starts, ends_at: ends, location: nz(s(fd, "location")), category: s(fd, "category") || "Culto", responsible: nz(s(fd, "responsible")), status: s(fd, "status") === "cancelado" ? "cancelado" : "confirmado" };
  const img = await uploadImage(sb, file(fd, "image"), "eventos"); if (img) row.image_url = img;
  if (id) { const { error } = await sb.from("events").update(row).eq("id", id); dbErr(error); }
  else {
    const weeks = Math.min(Math.max(parseInt(s(fd, "repeat_weeks") || "1", 10) || 1, 1), 60);
    const rows = Array.from({ length: weeks }, (_, i) => ({ ...row, created_by: user.id, starts_at: new Date(new Date(starts).getTime() + i * 7 * 864e5).toISOString(), ends_at: ends ? new Date(new Date(ends).getTime() + i * 7 * 864e5).toISOString() : null }));
    const { error } = await sb.from("events").insert(rows); dbErr(error);
  }
  revalidatePath("/agenda"); revalidatePath("/dashboard"); revalidatePath("/admin/agenda"); return { redirect: "/admin/agenda" };
}); }
export async function setEventStatus(id: string, status: "confirmado" | "cancelado") { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("events").update({ status }).eq("id", id); dbErr(error); revalidatePath("/agenda"); revalidatePath("/admin/agenda"); }); }
export async function deleteEvent(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("events").delete().eq("id", id); dbErr(error); revalidatePath("/agenda"); revalidatePath("/admin/agenda"); }); }

// ---------- MEMBROS ----------
export async function setMemberActive(id: string, active: boolean) { return guard(async () => {
  const { sb, user } = await requireAdmin(); if (id === user.id) throw new Error("Você não pode desativar a própria conta.");
  const { error } = await sb.from("profiles").update({ active }).eq("id", id); dbErr(error); revalidatePath("/admin/membros");
}); }
export async function adminUpdateMember(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin();
  const { error } = await sb.from("profiles").update({ full_name: s(fd, "full_name"), phone: nz(s(fd, "phone")), birth_date: nz(s(fd, "birth_date")), address: nz(s(fd, "address")), cep: nz(s(fd, "cep")), city: nz(s(fd, "city")), state: nz(s(fd, "state").toUpperCase()) }).eq("id", s(fd, "id")); dbErr(error);
  revalidatePath("/admin/membros"); return { redirect: "/admin/membros" };
}); }
export async function linkMemberToFamily(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const pid = s(fd, "profile_id"); const fid = s(fd, "family_id");
  const { data: p } = await sb.from("profiles").select("full_name,birth_date,phone,email").eq("id", pid).single();
  const { data: ex } = await sb.from("family_members").select("id").eq("family_id", fid).eq("profile_id", pid).maybeSingle();
  if (ex) throw new Error("Essa pessoa já está nesta família.");
  const { data: unl } = await sb.from("family_members").select("id").eq("family_id", fid).is("profile_id", null).ilike("email", p!.email).maybeSingle();
  const rel = s(fd, "relationship") || "Outro";
  const { error } = unl ? await sb.from("family_members").update({ profile_id: pid }).eq("id", unl.id) : await sb.from("family_members").insert({ family_id: fid, profile_id: pid, full_name: p!.full_name, birth_date: p!.birth_date, phone: p!.phone, email: p!.email, relationship: REL.includes(rel) ? rel : "Outro" }); dbErr(error);
  revalidatePath("/admin/familias"); revalidatePath("/admin/membros");
}); }

export async function deleteAccount(id: string) { return guard(async () => {
  const { sb, user } = await requireAdmin(); if (id === user.id) throw new Error("Você não pode excluir a própria conta.");
  const { data, error } = await sb.rpc("admin_delete_account", { p_id: id }); rpcOk(data, error);
  revalidatePath("/admin/membros"); revalidatePath("/admin/aprovacoes"); revalidatePath("/admin/familias"); revalidatePath("/admin");
}); }

// ---------- ADMINISTRADORES / CONFIG ----------
export async function addAdmin(fd: FormData) { return guard(async () => {
  const { sb, user, canManageAdmins } = await requireAdmin(); if (!canManageAdmins) throw new Error("Você não tem permissão para gerenciar administradores.");
  const { data: p } = await sb.from("profiles").select("id").ilike("email", s(fd, "email")).maybeSingle();
  if (!p) throw new Error("Nenhuma conta encontrada com esse e-mail. A pessoa precisa se cadastrar primeiro.");
  const { error } = await sb.from("admin_permissions").insert({ user_id: p.id, can_finance: fd.get("can_finance") === "on", can_manage_admins: fd.get("can_manage_admins") === "on", created_by: user.id });
  if (error) throw new Error("Essa pessoa já é administradora ou você não tem permissão."); revalidatePath("/admin/configuracoes");
}); }
export async function updateAdminPerm(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "user_id");
  if (id === user.id && fd.get("can_manage_admins") !== "on") throw new Error("Você não pode retirar a própria permissão de gerenciar administradores.");
  const { error } = await sb.from("admin_permissions").update({ can_finance: fd.get("can_finance") === "on", can_manage_admins: fd.get("can_manage_admins") === "on" }).eq("user_id", id); dbErr(error); revalidatePath("/admin/configuracoes");
}); }
export async function removeAdmin(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("admin_permissions").delete().eq("user_id", id); if (error) throw new Error(error.message.includes("próprio") ? "Você não pode remover seu próprio acesso." : "Sem permissão para remover administradores."); revalidatePath("/admin/configuracoes"); }); }
export async function saveSettings(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const accent = s(fd, "accent_color");
  const rows = [{ key: "church_name", value: s(fd, "church_name") || "Recomeçar Church" }, { key: "welcome_message", value: s(fd, "welcome_message") }, { key: "accent_color", value: /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#9A9A9A" }];
  const { error } = await sb.from("app_settings").upsert(rows); dbErr(error); revalidatePath("/", "layout");
}); }

// ---------- FINANCEIRO ----------
export async function addTransaction(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireFinance(); const type = s(fd, "type"); const amount = Number(s(fd, "amount").replace(/\./g, "").replace(",", "."));
  if (!["receita", "despesa"].includes(type)) throw new Error("Escolha receita ou despesa."); if (!(amount > 0)) throw new Error("Informe um valor maior que zero.");
  const { error } = await sb.from("financial_transactions").insert({ type, amount, category_id: nz(s(fd, "category_id")), description: nz(s(fd, "description")), occurred_on: s(fd, "occurred_on") || new Date().toISOString().slice(0, 10), created_by: user.id }); dbErr(error);
  revalidatePath("/admin/financeiro");
}); }
export async function deleteTransaction(id: string) { return guard(async () => { const { sb } = await requireFinance(); const { error } = await sb.from("financial_transactions").delete().eq("id", id); dbErr(error); revalidatePath("/admin/financeiro"); }); }
export async function addCategory(fd: FormData) { return guard(async () => {
  const { sb } = await requireFinance(); const name = s(fd, "name"); if (!name) throw new Error("Informe o nome da categoria.");
  const { error } = await sb.from("financial_categories").insert({ name, type: s(fd, "type") === "despesa" ? "despesa" : "receita" }); if (error) throw new Error("Essa categoria já existe."); revalidatePath("/admin/financeiro");
}); }
