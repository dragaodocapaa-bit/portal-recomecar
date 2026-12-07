"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ImagePlus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { saveHistoryPhotos } from "@/app/actions";
import { toast } from "@/components/ui";

// Envia as fotos direto do navegador para o armazenamento, já reduzidas (máx. 1800 px), e depois registra no capítulo.
async function shrink(file: File, max = 1800, q = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file); const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao preparar a imagem."))), "image/jpeg", q));
}
export function HistoryUploader({ chapter, remaining }: { chapter: number; remaining: number }) {
  const router = useRouter(); const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false);
  async function send() {
    const files = [...(input.current?.files ?? [])];
    if (!files.length) return toast("Escolha pelo menos uma foto.", "error");
    if (files.length > remaining) return toast(`Só cabem mais ${remaining} foto(s) neste capítulo.`, "error");
    setBusy(true);
    try {
      const sb = supabaseBrowser(); const urls: string[] = [];
      for (const f of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new Error("Envie fotos JPG, PNG ou WebP.");
        const blob = await shrink(f); const path = `historia/${crypto.randomUUID()}.jpg`;
        const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error("Não foi possível enviar a foto.");
        urls.push(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
      }
      const r = await saveHistoryPhotos(chapter, urls); if (r?.error) throw new Error(r.error);
      toast("Fotos adicionadas"); if (input.current) input.current.value = ""; router.refresh();
    } catch (e: any) { toast(e?.message || "Não foi possível enviar.", "error"); } finally { setBusy(false); }
  }
  if (remaining <= 0) return <p className="text-sm text-ink/60">Este capítulo já tem o máximo de fotos. Remova uma para enviar outra.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="input max-w-xs file:mr-3 file:rounded-lg file:border-0 file:bg-pine-soft file:px-3 file:py-1 file:text-sm file:font-semibold file:text-pine-dark" />
      <button type="button" className="btn" disabled={busy} onClick={send}>{busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}Enviar fotos</button>
    </div>);
}
