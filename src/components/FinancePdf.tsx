"use client";
import { useMemo, useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { financeReport } from "@/app/actions";
import { toast } from "@/components/ui";

// Botão "Exportar PDF" do financeiro: escolhe o período ANTES de gerar o relatório.
const TZ = "America/Sao_Paulo";
const pad = (n: number) => String(n).padStart(2, "0");
const todayBrt = () => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();
const br = (iso: string) => iso.split("-").reverse().join("/");
type Mode = "1" | "3" | "6" | "9" | "12" | "mes" | "ano";
const OPTIONS: [Mode, string][] = [["1", "Mês atual (1 mês)"], ["3", "Últimos 3 meses"], ["6", "Últimos 6 meses"], ["9", "Últimos 9 meses"], ["12", "Últimos 12 meses"], ["mes", "Escolher um mês"], ["ano", "Ano inteiro"]];

function range(mode: Mode, mes: string, ano: number) {
  const t = todayBrt(); const [y, m] = t.split("-").map(Number);
  if (mode === "ano") return { de: `${ano}-01-01`, ate: `${ano}-12-31` };
  if (mode === "mes") { const [yy, mm] = mes.split("-").map(Number); return { de: `${yy}-${pad(mm)}-01`, ate: `${yy}-${pad(mm)}-${lastDay(yy, mm)}` }; }
  const d0 = new Date(y, m - 1 - (Number(mode) - 1), 1);
  return { de: `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-01`, ate: t };
}

export function FinancePdf() {
  const t = todayBrt(); const y0 = Number(t.slice(0, 4));
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>("1"); const [mes, setMes] = useState(t.slice(0, 7)); const [ano, setAno] = useState(y0);
  const r = useMemo(() => (mode === "mes" && !/^\d{4}-\d{2}$/.test(mes) ? null : range(mode, mes, ano)), [mode, mes, ano]);

  async function gerar() {
    if (!r) return toast("Escolha o mês.", "error");
    setBusy(true);
    try {
      const data = await financeReport(r.de, r.ate); if ("error" in data) throw new Error(data.error);
      const { buildFinancePdf } = await import("@/lib/financePdf");
      await buildFinancePdf(r.de, r.ate, data.rows, data.prior);
      toast("PDF gerado"); setOpen(false);
    } catch (e: any) { toast(e?.message || "Não foi possível gerar o PDF.", "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="relative">
      <button type="button" className="btn-ghost" onClick={() => setOpen(!open)} aria-expanded={open}><FileDown size={16} />Exportar PDF</button>
      {open && (
        <div className="card absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] space-y-3 p-4 shadow-lg">
          <p className="font-semibold">Período do relatório</p>
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="input" aria-label="Período">{OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {mode === "mes" && <input type="month" value={mes} max={t.slice(0, 7)} onChange={(e) => setMes(e.target.value)} className="input" aria-label="Mês" />}
          {mode === "ano" && <select value={ano} onChange={(e) => setAno(Number(e.target.value))} className="input" aria-label="Ano">{Array.from({ length: 8 }, (_, i) => y0 - i).map((a) => <option key={a} value={a}>{a}</option>)}</select>}
          <p className="rounded-lg bg-pine-soft px-3 py-2 text-sm">{r ? <>De <b>{br(r.de)}</b> até <b>{br(r.ate)}</b></> : "Escolha o mês."}</p>
          <div className="flex gap-2"><button type="button" className="btn flex-1" disabled={busy || !r} onClick={gerar}>{busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}Gerar PDF</button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Fechar</button></div>
        </div>)}
    </div>);
}
