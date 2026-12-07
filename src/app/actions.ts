"use server";
import { revalidatePath } from "next/cache";
import { buildMail, sendBulk, siteUrl, type Mail } from "@/lib/email";
import { allMemberAddresses, ministryAddresses } from "@/lib/audience";
import { notifyNewIfDue } from "@/lib/churchMail";
import { gcalUrl } from "@/lib/ics";
import { parseHistory, HISTORY_MAX_PHOTOS } from "@/lib/history";
import { getSession, requireAdmin, requireFinance, requireUser } from "@/lib/auth";
import { uploadImage } from "@/lib/upload";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { brtToIso, fmtDate, fmtTime } from "@/lib/utils";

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
  const patch: Record<string, unknown> = { full_name: s(fd, "full_name"), phone: nz(s(fd, "phone")), birth_date: nz(s(fd, "birth_date")), address: nz(s(fd, "address")), cep: nz(s(fd, "cep")), city: nz(s(fd, "city")), state: nz(s(fd, "state").toUpperCase()), show_birthday: fd.get("show_birthday") === "on", notify_email: fd.get("notify_email") === "on" };
  if (["M", "F"].includes(s(fd, "gender"))) patch.gender = s(fd, "gender");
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

// ---------- CADASTRO PÚBLICO (individual; criança usa o e-mail do responsável) ----------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHILD_UNDER = 12; // menor de 12 anos = criança (0 a 11). Se quiser incluir 12 anos, troque para 13 aqui e "12 years" -> "13 years" na migration 0006.
const isChild = (bd: string) => { const d = new Date(bd + "T12:00:00"); if (isNaN(+d)) return false; const lim = new Date(); lim.setFullYear(lim.getFullYear() - CHILD_UNDER); return d > lim; };
export type RegInput = { origin: string; full_name: string; email: string; password: string; birth_date: string; gender: string; phone: string; address: string; cep: string; city: string; state: string; avatar_url: string };
export async function registerAccount(i: RegInput): Promise<{ error?: string; signedIn?: boolean; loginEmail?: string; child?: boolean }> {
  try {
    const lim = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
    const name = lim(i.full_name, 150); const email = lim(i.email, 200).toLowerCase();
    if (name.length < 3 || !EMAIL.test(email) || String(i.password ?? "").length < 8) throw new Error("Confira nome, e-mail e senha (mínimo 8 caracteres).");
    if (!i.birth_date) throw new Error("Informe a data de nascimento.");
    const child = isChild(i.birth_date);
    if (!child && !["M", "F"].includes(i.gender)) throw new Error("Informe o sexo (masculino ou feminino).");
    // Criança: o e-mail digitado é o do RESPONSÁVEL. Como o login exige e-mail único, a conta da criança usa um endereço
    // "apelido" (responsavel+crianca-xxxx@provedor) que chega na mesma caixa de entrada do responsável.
    let authEmail = email;
    if (child) {
      const [local, domain] = email.split("@"); const base = local.split("+")[0];
      authEmail = `${base}+crianca-${Math.random().toString(36).slice(2, 7)}@${domain}`;
    }
    const { data, error } = await supabaseServer().auth.signUp({ email: authEmail, password: i.password, options: { emailRedirectTo: `${i.origin}/auth/callback`, data: {
      full_name: name, birth_date: i.birth_date, gender: i.gender, phone: lim(i.phone, 30), address: lim(i.address, 200), cep: lim(i.cep, 12), city: lim(i.city, 100), state: lim(i.state, 2), avatar_url: i.avatar_url,
      ...(child ? { guardian_email: email } : {}) } } });
    if (error) throw new Error(error.message.includes("registered") ? "Este e-mail já está cadastrado." : "Não foi possível criar a conta. Confira os dados.");
    const u = data.user; if (!u || (u.identities && u.identities.length === 0)) throw new Error("Este e-mail já está cadastrado.");
    return { signedIn: !!data.session, loginEmail: authEmail, child };
  } catch (e: any) { return { error: e instanceof Error ? e.message : "Não foi possível concluir o cadastro." }; }
}

type Rpc = { ok: boolean; error?: string };
const rpcOk = (data: unknown, error: { message: string } | null) => { dbErr(error); const r = data as Rpc | null; if (!r?.ok) throw new Error(r?.error ?? "Não foi possível concluir a ação."); return r; };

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
  const row: Record<string, unknown> = { title: s(fd, "title"), description: nz(s(fd, "description")), category: s(fd, "category") || "Geral", event_date: nz(s(fd, "event_date")), event_time: nz(s(fd, "event_time")), cta_label: nz(s(fd, "cta_label")), cta_url: nz(s(fd, "cta_url")), featured: fd.get("featured") === "on", visibility: s(fd, "visibility") === "link" ? "link" : "membros", notify_email: fd.get("notify_email") === "on", published_at: s(fd, "published_at") ? brtToIso(s(fd, "published_at")) : new Date().toISOString() };
  const url = row.cta_url as string | null; if (url && !/^https?:\/\//i.test(url)) throw new Error("O link do botão deve começar com http:// ou https://");
  const img = await uploadImage(sb, file(fd, "cover"), "posts"); if (img) row.cover_url = img;
  let pid = id; if (id) { const { error } = await sb.from("posts").update(row).eq("id", id); dbErr(error); } else { const { data, error } = await sb.from("posts").insert({ ...row, created_by: user.id }).select("id").single(); dbErr(error); pid = data!.id; }
  await notifyNewIfDue("posts", pid); // e-mail para todos os membros, se marcado (publicação agendada: o cron envia na hora certa)
  revalidatePath("/dashboard"); revalidatePath("/admin/publicacoes"); return { redirect: "/admin/publicacoes" };
}); }
export async function deletePost(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("posts").delete().eq("id", id); dbErr(error); revalidatePath("/dashboard"); revalidatePath("/admin/publicacoes"); }); }

// ---------- AVISOS ----------
export async function saveAnnouncement(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "id"); if (!s(fd, "title")) throw new Error("Informe o título.");
  const row: Record<string, unknown> = { title: s(fd, "title"), body: nz(s(fd, "body")), category: s(fd, "category") || "Geral", priority: s(fd, "priority") || "normal", pinned: fd.get("pinned") === "on", visibility: s(fd, "visibility") === "link" ? "link" : "membros", notify_email: fd.get("notify_email") === "on", event_at: s(fd, "event_at") ? brtToIso(s(fd, "event_at")) : null, published_at: s(fd, "published_at") ? brtToIso(s(fd, "published_at")) : new Date().toISOString(), expires_at: s(fd, "expires_at") ? brtToIso(s(fd, "expires_at")) : null };
  const img = await uploadImage(sb, file(fd, "image"), "avisos"); if (img) row.image_url = img;
  let aid = id; if (id) { const { error } = await sb.from("announcements").update(row).eq("id", id); dbErr(error); } else { const { data, error } = await sb.from("announcements").insert({ ...row, created_by: user.id }).select("id").single(); dbErr(error); aid = data!.id; }
  await notifyNewIfDue("announcements", aid); // e-mail para todos os membros, se marcado (aviso agendado: o cron envia na hora certa)
  revalidatePath("/dashboard"); revalidatePath("/avisos"); revalidatePath("/admin/avisos"); return { redirect: "/admin/avisos" };
}); }
export async function deleteAnnouncement(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("announcements").delete().eq("id", id); dbErr(error); revalidatePath("/avisos"); revalidatePath("/admin/avisos"); }); }

// ---------- EVENTOS ----------
export async function saveEvent(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const id = s(fd, "id"); if (!s(fd, "title") || !s(fd, "starts_at")) throw new Error("Informe título e data de início.");
  const starts = brtToIso(s(fd, "starts_at")); const ends = s(fd, "ends_at") ? brtToIso(s(fd, "ends_at")) : null;
  if (ends && ends < starts) throw new Error("O término deve ser depois do início.");
  const row: Record<string, unknown> = { title: s(fd, "title"), description: nz(s(fd, "description")), starts_at: starts, ends_at: ends, location: nz(s(fd, "location")), category: s(fd, "category") || "Culto", responsible: nz(s(fd, "responsible")), status: s(fd, "status") === "cancelado" ? "cancelado" : "confirmado", visibility: s(fd, "visibility") === "link" ? "link" : "membros" };
  const img = await uploadImage(sb, file(fd, "image"), "eventos"); if (img) row.image_url = img;
  if (id) { const { error } = await sb.from("events").update(row).eq("id", id); dbErr(error); }
  else {
    const weeks = Math.min(Math.max(parseInt(s(fd, "repeat_weeks") || "1", 10) || 1, 1), 60);
    const rows = Array.from({ length: weeks }, (_, i) => ({ ...row, created_by: user.id, starts_at: new Date(new Date(starts).getTime() + i * 7 * 864e5).toISOString(), ends_at: ends ? new Date(new Date(ends).getTime() + i * 7 * 864e5).toISOString() : null }));
    const { error } = await sb.from("events").insert(rows); dbErr(error);
    // e-mail para TODOS os membros (só eventos públicos e confirmados, e se a caixa "Avisar por e-mail" estiver marcada)
    if (fd.get("notify_email") === "on" && row.visibility === "membros" && row.status === "confirmado") {
      await mailSafe(allMemberAddresses(), buildMail({ subject: `Novo evento: ${row.title}`, tag: `Novo evento · ${row.category}`, title: String(row.title),
        lines: [`Data: ${longWhen(starts)}${weeks > 1 ? ` (repete toda semana, ${weeks} vezes)` : ""}`, ...(row.location ? [`Local: ${row.location}`] : []), ...(row.responsible ? [`Responsável: ${row.responsible}`] : [])], body: row.description as string | null,
        cta: { label: "Ver na agenda", url: `${siteUrl()}/agenda` }, extra: { label: "Adicionar ao Google Agenda", url: gcalUrl({ uid: "novo", title: String(row.title), start: starts, end: ends, location: row.location as string | null }) } }));
    }
  }
  revalidatePath("/agenda"); revalidatePath("/dashboard"); revalidatePath("/admin/agenda"); return { redirect: "/admin/agenda" };
}); }
export async function setEventStatus(id: string, status: "confirmado" | "cancelado") { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("events").update({ status }).eq("id", id); dbErr(error); revalidatePath("/agenda"); revalidatePath("/admin/agenda"); }); }
export async function deleteEvent(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("events").delete().eq("id", id); dbErr(error); revalidatePath("/agenda"); revalidatePath("/admin/agenda"); }); }

// ---------- RELATÓRIO FINANCEIRO (PDF) ----------
export async function financeReport(de: string, ate: string): Promise<{ error: string } | { rows: { occurred_on: string; type: "receita" | "despesa"; amount: number; description: string | null; category: string | null }[]; prior: number }> {
  try {
    const { sb } = await requireFinance();
    const ok = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(+new Date(v + "T12:00:00"));
    if (!ok(de) || !ok(ate) || de > ate) return { error: "Período inválido." };
    if (+new Date(ate) - +new Date(de) > 400 * 864e5) return { error: "Escolha no máximo 12 meses por relatório." };
    const [cur, before] = await Promise.all([
      sb.from("financial_transactions").select("occurred_on,type,amount,description,financial_categories(name)").gte("occurred_on", de).lte("occurred_on", ate).order("occurred_on").limit(20000),
      sb.from("financial_transactions").select("type,amount").lt("occurred_on", de).limit(200000),
    ]);
    if (cur.error || before.error) return { error: "Não foi possível buscar os lançamentos." };
    const prior = (before.data ?? []).reduce((a, x: any) => a + (x.type === "receita" ? 1 : -1) * Number(x.amount), 0);
    return { prior, rows: (cur.data ?? []).map((x: any) => ({ occurred_on: x.occurred_on, type: x.type, amount: Number(x.amount), description: x.description, category: x.financial_categories?.name ?? null })) };
  } catch (e) { return { error: e instanceof Error && !e.message.startsWith("NEXT_") ? e.message : "Sem permissão para o financeiro." }; }
}

// ---------- E-MAILS ----------
// Falha no envio nunca derruba a publicação: o item já foi salvo; só registramos o erro no log do servidor.
async function mailSafe(addrs: Promise<string[]>, mail: Mail) { try { const r = await sendBulk(await addrs, mail); if (r.skipped) console.warn(r.skipped); } catch (e) { console.error("email:", e); } }
const longWhen = (iso: string) => `${fmtDate(iso, { weekday: "long", day: "2-digit", month: "long" })} às ${fmtTime(iso)}`;

// ---------- MINISTÉRIOS ----------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveMinistry(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const id = s(fd, "id"); const name = s(fd, "name");
  if (name.length < 2) throw new Error("Informe o nome do ministério.");
  const row = { name: name.slice(0, 80), description: nz(s(fd, "description").slice(0, 300)) };
  if (id) { const { error } = await sb.from("ministries").update(row).eq("id", id); dbErr(error, "Já existe um ministério com esse nome."); }
  else { const { data, error } = await sb.from("ministries").insert(row).select("id").single(); dbErr(error, "Já existe um ministério com esse nome."); revalidatePath("/admin/ministerios"); return { redirect: `/admin/ministerios/${data!.id}` }; }
  revalidatePath("/admin/ministerios"); revalidatePath("/ministerios");
}); }
export async function deleteMinistry(id: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("ministries").delete().eq("id", id); dbErr(error); revalidatePath("/admin/ministerios"); revalidatePath("/ministerios"); return { redirect: "/admin/ministerios" }; }); }
export async function addMinistryMember(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const mid = s(fd, "ministry_id"); const pid = s(fd, "profile_id");
  if (!UUID.test(mid) || !UUID.test(pid)) throw new Error("Escolha um membro.");
  const { error } = await sb.from("ministry_members").upsert({ ministry_id: mid, profile_id: pid, role: s(fd, "role") === "lider" ? "lider" : "membro" }, { onConflict: "ministry_id,profile_id" }); dbErr(error);
  revalidatePath(`/admin/ministerios/${mid}`); revalidatePath("/ministerios");
}); }
export async function setMinistryRole(mid: string, pid: string, role: "lider" | "membro") { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("ministry_members").update({ role }).eq("ministry_id", mid).eq("profile_id", pid); dbErr(error); revalidatePath(`/admin/ministerios/${mid}`); revalidatePath(`/ministerios/${mid}`); }); }
export async function removeMinistryMember(mid: string, pid: string) { return guard(async () => { const { sb } = await requireAdmin(); const { error } = await sb.from("ministry_members").delete().eq("ministry_id", mid).eq("profile_id", pid); dbErr(error); revalidatePath(`/admin/ministerios/${mid}`); revalidatePath("/ministerios"); }); }

// Publicar no mural do ministério: administrador ou líder daquele ministério (a segurança é feita pelo banco)
export async function saveMinistryPost(fd: FormData) { return guard(async () => {
  const { sb, user } = await requireUser(); const mid = s(fd, "ministry_id"); const kind = s(fd, "kind"); const title = s(fd, "title");
  if (!UUID.test(mid) || !["aviso", "reuniao", "enquete"].includes(kind)) throw new Error("Dados inválidos.");
  if (!title) throw new Error("Informe o título.");
  const row: Record<string, unknown> = { ministry_id: mid, kind, title: title.slice(0, 160), body: nz(s(fd, "body").slice(0, 2000)), author_id: user.id };
  let labels: string[] = [];
  if (kind === "reuniao") {
    if (!s(fd, "event_at")) throw new Error("Informe a data e a hora da reunião.");
    row.event_at = brtToIso(s(fd, "event_at")); row.location = nz(s(fd, "location").slice(0, 160));
    labels = ["Vou", "Talvez", "Não posso"];
  }
  if (kind === "enquete") {
    labels = [...new Set(s(fd, "options").split("\n").map((l) => l.trim().slice(0, 80)).filter(Boolean))];
    if (labels.length < 2 || labels.length > 10) throw new Error("Informe de 2 a 10 opções, uma por linha.");
    row.multiple = fd.get("multiple") === "on"; if (s(fd, "closes_at")) row.closes_at = brtToIso(s(fd, "closes_at"));
  }
  const { data, error } = await sb.from("ministry_posts").insert(row).select("id").single(); dbErr(error, "Você não tem permissão para publicar neste ministério.");
  if (labels.length) {
    const { error: e2 } = await sb.from("ministry_poll_options").insert(labels.map((label, position) => ({ post_id: data!.id, label, position })));
    if (e2) { await sb.from("ministry_posts").delete().eq("id", data!.id); throw new Error("Não foi possível criar as opções."); }
  }
  // e-mail só para os participantes DESTE ministério (se a caixa "Avisar por e-mail" estiver marcada)
  if (fd.get("notify_email") === "on") {
    const { data: mn } = await sb.from("ministries").select("name").eq("id", mid).maybeSingle(); const name = mn?.name ?? "Ministério"; const link = `${siteUrl()}/ministerios/${mid}/${data!.id}`;
    const mail = kind === "reuniao"
      ? buildMail({ subject: `Nova reunião (${name}): ${title}`, tag: `Reunião · ${name}`, title, lines: [`Data: ${longWhen(row.event_at as string)}`, ...(row.location ? [`Local: ${row.location}`] : [])], body: row.body as string | null, cta: { label: "Ver e confirmar presença", url: link },
          extra: { label: "Adicionar ao Google Agenda", url: gcalUrl({ uid: "novo", title: `${name}: ${title}`, start: row.event_at as string, location: row.location as string | null }) } })
      : buildMail({ subject: `${kind === "enquete" ? "Nova enquete" : "Novo aviso"} (${name}): ${title}`, tag: `${kind === "enquete" ? "Enquete" : "Aviso"} · ${name}`, title, body: row.body as string | null, cta: { label: kind === "enquete" ? "Votar agora" : "Ler no portal", url: link } });
    await mailSafe(ministryAddresses(mid), mail);
  }
  revalidatePath(`/ministerios/${mid}`);
}); }
export async function deleteMinistryPost(id: string, mid: string) { return guard(async () => { const { sb } = await requireUser(); const { error } = await sb.from("ministry_posts").delete().eq("id", id); dbErr(error); revalidatePath(`/ministerios/${mid}`); }); }
export async function voteMinistry(optionId: string, mid: string) { return guard(async () => {
  if (!UUID.test(optionId)) throw new Error("Opção inválida.");
  const { sb } = await requireUser(); const { data, error } = await sb.rpc("ministry_vote", { p_option: optionId }); dbErr(error);
  const r = data as { ok: boolean; error?: string } | null; if (!r?.ok) throw new Error(r?.error ?? "Não foi possível registrar sua resposta.");
  revalidatePath(`/ministerios/${mid}`);
}); }

// ---------- MEMBROS ----------
export async function setMemberActive(id: string, active: boolean) { return guard(async () => {
  const { sb, user } = await requireAdmin(); if (id === user.id) throw new Error("Você não pode desativar a própria conta.");
  const { error } = await sb.from("profiles").update({ active }).eq("id", id); dbErr(error); revalidatePath("/admin/membros");
}); }
export async function adminUpdateMember(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin();
  const { error } = await sb.from("profiles").update({ full_name: s(fd, "full_name"), phone: nz(s(fd, "phone")), birth_date: nz(s(fd, "birth_date")), address: nz(s(fd, "address")), cep: nz(s(fd, "cep")), city: nz(s(fd, "city")), state: nz(s(fd, "state").toUpperCase()), gender: ["M", "F"].includes(s(fd, "gender")) ? s(fd, "gender") : null }).eq("id", s(fd, "id")); dbErr(error);
  revalidatePath("/admin/membros"); return { redirect: "/admin/membros" };
}); }
export async function deleteAccount(id: string) { return guard(async () => {
  const { sb, user } = await requireAdmin(); if (id === user.id) throw new Error("Você não pode excluir a própria conta.");
  const { data, error } = await sb.rpc("admin_delete_account", { p_id: id }); rpcOk(data, error);
  revalidatePath("/admin/membros"); revalidatePath("/admin/aprovacoes"); revalidatePath("/admin");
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

// ---------- NOSSA HISTÓRIA (fotos dos capítulos) ----------
const HIST_BASE = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/historia/`;
async function readHistory(sb: any) { const { data } = await sb.from("app_settings").select("value").eq("key", "history_photos").maybeSingle(); return parseHistory(data?.value); }
export async function saveHistoryPhotos(chapter: number, urls: string[]) { return guard(async () => {
  const { sb } = await requireAdmin(); if (!Number.isInteger(chapter) || chapter < 1 || chapter > 7) throw new Error("Capítulo inválido.");
  const ok = (Array.isArray(urls) ? urls : []).filter((u) => typeof u === "string" && u.startsWith(HIST_BASE()));
  if (!ok.length) throw new Error("Nenhuma foto válida foi enviada.");
  const cur = await readHistory(sb); const list = [...(cur[String(chapter)] ?? []), ...ok];
  if (list.length > HISTORY_MAX_PHOTOS) throw new Error(`Cada capítulo aceita até ${HISTORY_MAX_PHOTOS} fotos. Remova alguma antes de enviar mais.`);
  cur[String(chapter)] = list;
  const { error } = await sb.from("app_settings").upsert({ key: "history_photos", value: JSON.stringify(cur) }); dbErr(error);
  revalidatePath("/historia"); revalidatePath("/admin/historia");
}); }
export async function removeHistoryPhoto(chapter: number, url: string) { return guard(async () => {
  const { sb } = await requireAdmin(); const cur = await readHistory(sb); const k = String(chapter);
  cur[k] = (cur[k] ?? []).filter((u) => u !== url);
  const { error } = await sb.from("app_settings").upsert({ key: "history_photos", value: JSON.stringify(cur) }); dbErr(error);
  if (url.startsWith(HIST_BASE())) await sb.storage.from("media").remove([`historia/${url.slice(HIST_BASE().length)}`]); // apaga o arquivo também (se falhar, não tem problema)
  revalidatePath("/historia"); revalidatePath("/admin/historia");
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
