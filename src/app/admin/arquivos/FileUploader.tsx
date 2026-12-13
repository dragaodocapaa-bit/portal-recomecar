"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { toast } from "@/components/ui";
import { confirmUpload, getFileUrl, prepareUpload } from "./actions";

// Envia direto do navegador para o armazenamento privado (sem passar o arquivo pelo servidor do site).
export function FileUploader({ folderId, restricted }: { folderId: string | null; restricted: boolean }) {
  const router = useRouter(); const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null); const [over, setOver] = useState(false);

  async function send(files: File[]) {
    if (!files.length || busy) return;
    let ok = 0;
    for (const f of files) {
      setBusy(f.name);
      try {
        const p = await prepareUpload(folderId, f.name, f.size);
        if (p.error || !p.path || !p.token) throw new Error(p.error ?? "Não foi possível preparar o envio.");
        const { error } = await supabaseBrowser().storage.from("arquivos").uploadToSignedUrl(p.path, p.token, f, { contentType: p.contentType });
        if (error) throw new Error("Não foi possível enviar o arquivo.");
        const c = await confirmUpload(folderId, p.path, f.name);
        if (c?.error) throw new Error(c.error);
        ok++;
      } catch (e: any) { toast(`${f.name}: ${e?.message ?? "falha no envio"}`, "error"); }
    }
    setBusy(null); if (input.current) input.current.value = "";
    if (ok) { toast(ok === 1 ? "Arquivo enviado" : `${ok} arquivos enviados`); router.refresh(); }
  }

  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); send(Array.from(e.dataTransfer.files)); }}
      className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${over ? "border-pine bg-pine-soft" : "border-line bg-white"}`}>
      {busy ? <><Loader2 className="animate-spin" size={22} /><p className="text-sm">Enviando <b>{busy}</b>…</p></> : <>
        <Upload size={22} />
        <p className="text-sm font-semibold">Arraste os arquivos aqui ou escolha no computador/celular</p>
        <p className="text-xs text-ink/60">PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP e imagens · até 25 MB cada{restricted ? " · esta pasta é restrita ao financeiro" : ""}</p>
        <button type="button" className="btn mt-1" onClick={() => input.current?.click()}>Escolher arquivos</button></>}
      <input ref={input} type="file" multiple className="hidden" onChange={(e) => send(Array.from(e.target.files ?? []))}
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,.jpg,.jpeg,.png,.webp" />
    </div>);
}

export function DownloadButton({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-ghost !py-2" disabled={busy} aria-label={`Baixar ${name}`} onClick={async () => {
      setBusy(true);
      try { const r = await getFileUrl(id); if (r.error || !r.url) throw new Error(r.error); window.location.href = r.url; }
      catch (e: any) { toast(e?.message || "Não foi possível baixar o arquivo.", "error"); } finally { setBusy(false); }
    }}>{busy ? <Loader2 size={14} className="animate-spin" /> : "Baixar"}</button>);
}
