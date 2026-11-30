import type { SupabaseClient } from "@supabase/supabase-js";
export async function uploadImage(sb: SupabaseClient, file: File | null, folder: string, bucket = "media"): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Envie uma imagem JPG, PNG ou WebP.");
  if (file.size > (bucket === "avatars" ? 2 : 5) * 1024 * 1024) throw new Error(`A imagem deve ter no máximo ${bucket === "avatars" ? 2 : 5} MB.`);
  const ext = file.type.split("/")[1];
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw new Error("Não foi possível enviar a imagem.");
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
