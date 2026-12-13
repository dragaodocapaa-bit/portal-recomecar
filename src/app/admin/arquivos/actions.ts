"use server";
// Arquivos da administração. O bucket "arquivos" é privado: o navegador só envia por um link de upload temporário
// e só baixa por um link temporário (60 s) gerado aqui depois de conferir a permissão (RLS das tabelas file_*).
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const BUCKET = "arquivos";
const MAX_BYTES = 25 * 1024 * 1024;
const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", csv: "text/csv", txt: "text/plain", zip: "application/zip",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
};
type R = { error?: string; ok?: boolean };
const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const guard = async (fn: () => Promise<void>): Promise<R> => {
  try { await fn(); return { ok: true }; } catch (e: any) { if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e; return { error: e instanceof Error ? e.message : "Não foi possível concluir a ação." }; }
};
const clean = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[_.]+|[_.]+$/g, "");
const displayName = (s: string) => s.replace(/[\u0000-\u001f\\/]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
const refresh = () => revalidatePath("/admin/arquivos");

// A pasta precisa estar visível para quem pede (a RLS esconde as "somente financeiro" de quem não tem a permissão).
async function folderOf(sb: SupabaseClient, id: string | null): Promise<{ id: string | null; finance_only: boolean }> {
  if (!id) return { id: null, finance_only: false };
  const { data } = await sb.from("file_folders").select("id,finance_only").eq("id", id).maybeSingle();
  if (!data) throw new Error("Pasta não encontrada ou sem permissão.");
  return data;
}

export async function createFolder(fd: FormData) { return guard(async () => {
  const { sb, user, canFinance } = await requireAdmin();
  const name = displayName(str(fd, "name")); const parentId = str(fd, "parent_id") || null;
  if (!name) throw new Error("Informe o nome da pasta.");
  if (name.length > 80) throw new Error("O nome da pasta pode ter no máximo 80 caracteres.");
  const parent = await folderOf(sb, parentId);
  const wantsRestricted = str(fd, "finance_only") === "on";
  if (wantsRestricted && !canFinance) throw new Error("Só quem tem permissão financeira pode criar pasta restrita ao financeiro.");
  const { error } = await sb.from("file_folders").insert({ name, parent_id: parent.id, finance_only: parent.finance_only || wantsRestricted, created_by: user.id });
  if (error) throw new Error(error.code === "23505" ? "Já existe uma pasta com esse nome aqui." : "Não foi possível criar a pasta.");
  refresh();
}); }

// 1) o navegador pede permissão para enviar e recebe um link de upload temporário
export async function prepareUpload(folderId: string | null, fileName: string, size: number): Promise<{ error?: string; path?: string; token?: string; contentType?: string }> {
  try {
    const { sb, user } = await requireAdmin();
    if (!(size > 0)) throw new Error("O arquivo está vazio.");
    if (size > MAX_BYTES) throw new Error("O arquivo deve ter no máximo 25 MB.");
    const ext = (fileName.split(".").pop() ?? "").toLowerCase(); const contentType = EXT_MIME[ext];
    if (!contentType) throw new Error("Tipo de arquivo não permitido. Envie PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP ou imagem (JPG, PNG, WebP).");
    await folderOf(sb, folderId);
    const base = clean(fileName.replace(/\.[^.]+$/, "")).slice(0, 80) || "arquivo";
    const path = `${user.id}/${crypto.randomUUID()}-${base}.${ext}`;
    const { data, error } = await supabaseAdmin().storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new Error("Não foi possível preparar o envio.");
    return { path, token: data.token, contentType };
  } catch (e: any) { if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e; return { error: e instanceof Error ? e.message : "Não foi possível preparar o envio." }; }
}

// 2) depois que o arquivo subiu, registra na pasta (confere que o arquivo existe e está na pasta do próprio usuário)
export async function confirmUpload(folderId: string | null, path: string, name: string) { return guard(async () => {
  const { sb, user } = await requireAdmin(); const admin = supabaseAdmin();
  const [owner, file] = path.split("/");
  if (owner !== user.id || !file || path.includes("..") || path.split("/").length !== 2) throw new Error("Envio inválido.");
  const folder = await folderOf(sb, folderId);
  const { data: found } = await admin.storage.from(BUCKET).list(user.id, { search: file.slice(0, 36), limit: 5 });
  const obj = (found ?? []).find((o) => o.name === file);
  if (!obj) throw new Error("O arquivo não chegou ao servidor. Tente enviar de novo.");
  const ext = (file.split(".").pop() ?? "").toLowerCase();
  const { error } = await sb.from("file_items").insert({ folder_id: folder.id, name: displayName(name) || file, storage_path: path, size_bytes: Number((obj.metadata as any)?.size ?? 0), mime_type: EXT_MIME[ext] ?? null, finance_only: folder.finance_only, created_by: user.id });
  if (error) { await admin.storage.from(BUCKET).remove([path]); throw new Error("Não foi possível registrar o arquivo na pasta."); }
  refresh();
}); }

export async function getFileUrl(id: string): Promise<{ error?: string; url?: string }> {
  try {
    const { sb } = await requireAdmin();
    const { data: f } = await sb.from("file_items").select("storage_path,name").eq("id", id).maybeSingle();
    if (!f) throw new Error("Arquivo não encontrado ou sem permissão.");
    const { data, error } = await supabaseAdmin().storage.from(BUCKET).createSignedUrl(f.storage_path, 60, { download: f.name });
    if (error || !data) throw new Error("Não foi possível gerar o link do arquivo.");
    return { url: data.signedUrl };
  } catch (e: any) { if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e; return { error: e instanceof Error ? e.message : "Não foi possível baixar o arquivo." }; }
}

export async function deleteFile(id: string) { return guard(async () => {
  const { sb } = await requireAdmin();
  const { data: f } = await sb.from("file_items").select("storage_path").eq("id", id).maybeSingle();
  if (!f) throw new Error("Arquivo não encontrado ou sem permissão.");
  const { error: se } = await supabaseAdmin().storage.from(BUCKET).remove([f.storage_path]);
  if (se) throw new Error("Não foi possível apagar o arquivo. Tente de novo.");
  const { error } = await sb.from("file_items").delete().eq("id", id);
  if (error) throw new Error("Você não tem permissão para excluir este arquivo.");
  refresh();
}); }

export async function moveFile(fd: FormData) { return guard(async () => {
  const { sb } = await requireAdmin(); const id = str(fd, "id"); const target = await folderOf(sb, str(fd, "folder_id") || null);
  const { data: f } = await sb.from("file_items").select("id,finance_only,folder_id").eq("id", id).maybeSingle();
  if (!f) throw new Error("Arquivo não encontrado ou sem permissão.");
  if (f.finance_only && !target.finance_only) throw new Error("Arquivo “somente financeiro” só pode ser movido para uma pasta “somente financeiro”.");
  const { error } = await sb.from("file_items").update({ folder_id: target.id, finance_only: f.finance_only || target.finance_only }).eq("id", id);
  if (error) throw new Error("Não foi possível mover o arquivo.");
  refresh();
}); }

// Apaga a pasta, as subpastas e todos os arquivos dentro (inclusive do armazenamento).
export async function deleteFolder(id: string) { return guard(async () => {
  const { sb, canFinance } = await requireAdmin(); const admin = supabaseAdmin();
  await folderOf(sb, id);
  const { data: all } = await admin.from("file_folders").select("id,parent_id,finance_only").limit(100000);
  const kids = new Map<string, string[]>(); for (const f of all ?? []) { if (f.parent_id) kids.set(f.parent_id, [...(kids.get(f.parent_id) ?? []), f.id]); }
  const ids: string[] = [id]; for (let i = 0; i < ids.length; i++) ids.push(...(kids.get(ids[i]) ?? []));
  if (!canFinance && (all ?? []).some((f) => ids.includes(f.id) && f.finance_only)) throw new Error("Esta pasta contém itens restritos ao financeiro. Peça a um administrador com permissão financeira.");
  const { data: files } = await admin.from("file_items").select("storage_path").in("folder_id", ids).limit(100000);
  const paths = (files ?? []).map((f) => f.storage_path);
  for (let i = 0; i < paths.length; i += 100) { const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + 100)); if (error) throw new Error("Não foi possível apagar os arquivos da pasta."); }
  const { error } = await sb.from("file_folders").delete().eq("id", id);
  if (error) throw new Error("Você não tem permissão para excluir esta pasta.");
  refresh();
}); }
