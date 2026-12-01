"use client";
import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "@/components/ui";
import type { ReportSection } from "@/lib/reportPdf";
export function PdfButton({ title, subtitle, summary, sections, file }: { title: string; subtitle?: string; summary?: [string, string | number][]; sections: ReportSection[]; file: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-ghost" disabled={busy} onClick={async () => {
      setBusy(true);
      try { const { buildReportPdf } = await import("@/lib/reportPdf"); await buildReportPdf({ title, subtitle, summary, sections, file }); }
      catch { toast("Não foi possível gerar o PDF.", "error"); } finally { setBusy(false); }
    }}>{busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}Exportar PDF</button>
  );
}
