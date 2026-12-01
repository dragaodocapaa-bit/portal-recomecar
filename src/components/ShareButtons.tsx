"use client";
import { Link2, MessageCircle } from "lucide-react";
import { toast } from "@/components/ui";
// Botões de compartilhamento de um item: copiar o link público e abrir no WhatsApp.
export function ShareButtons({ token, title }: { token: string; title: string }) {
  const url = () => `${location.origin}/c/${token}`;
  async function copy() {
    try { await navigator.clipboard.writeText(url()); toast("Link copiado"); }
    catch { window.prompt("Copie o link:", url()); }
  }
  return (<>
    <button type="button" onClick={copy} className="btn-ghost !py-2"><Link2 size={15} />Copiar link</button>
    <button type="button" aria-label="Enviar pelo WhatsApp" title="Enviar pelo WhatsApp" className="btn-ghost !py-2" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${title}\n${url()}`)}`, "_blank", "noopener")}><MessageCircle size={15} /></button>
  </>);
}
