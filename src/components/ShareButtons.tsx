"use client";
import { Link2, MessageCircle } from "lucide-react";
import { toast } from "@/components/ui";
// Botões de compartilhamento: copia (ou abre no WhatsApp) uma mensagem pronta com título, data/local e o link.
export function ShareButtons({ token, title, lines = [], path, cta }: { token?: string; title: string; lines?: string[]; path?: string; cta?: string }) {
  const message = () => [`*${title}*`, ...lines, "", cta ?? "Recomeçar Church - veja todos os detalhes:", `${location.origin}${path ?? `/c/${token}`}`].join("\n");
  async function copy() {
    const m = message();
    try { await navigator.clipboard.writeText(m); toast("Mensagem com o link copiada"); }
    catch { window.prompt("Copie a mensagem:", m); }
  }
  return (<>
    <button type="button" onClick={copy} className="btn-ghost !py-2"><Link2 size={15} />Copiar mensagem</button>
    <button type="button" aria-label="Enviar pelo WhatsApp" title="Enviar pelo WhatsApp" className="btn-ghost !py-2" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, "_blank", "noopener")}><MessageCircle size={15} /></button>
  </>);
}
