// Relatório financeiro em PDF (A4), formal, com a logo da igreja. Roda no navegador.
import { brl, MONTHS } from "@/lib/utils";

export type FinRow = { occurred_on: string; type: "receita" | "despesa"; amount: number; description: string | null; category: string | null };
type RGB = [number, number, number];
const INK: RGB = [17, 17, 17], GRAY: RGB = [105, 105, 105], LINE: RGB = [205, 205, 205], SOFT: RGB = [245, 245, 245], HEAD: RGB = [38, 38, 38], RED: RGB = [153, 27, 27];
const TZ = "America/Sao_Paulo"; const M = 15; const W = 210;
const br = (iso: string) => iso.split("-").reverse().join("/");
const monthLabel = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]}/${k.slice(0, 4)}`;

async function loadLogo(): Promise<string | null> {
  try {
    const blob = await (await fetch("/logo-dark.png")).blob();
    return await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("logo")); r.readAsDataURL(blob); });
  } catch { return null; }
}

export async function buildFinancePdf(de: string, ate: string, rows: FinRow[], prior: number) {
  const { jsPDF } = await import("jspdf"); const autoTable = (await import("jspdf-autotable")).default;
  const logo = await loadLogo(); const doc = new jsPDF({ unit: "mm", format: "a4" });
  const emit = new Date().toLocaleString("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
  const sum = (t: string) => rows.filter((r) => r.type === t).reduce((a, r) => a + Number(r.amount), 0);
  const rec = sum("receita"), des = sum("despesa"), res = rec - des, final = prior + res;

  // ---- cabeçalho da primeira página
  const LH = 52 * 341 / 925;
  if (logo) doc.addImage(logo, "PNG", M, 12, 52, LH); else { doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...INK); doc.text("Recomeçar Church", M, 24); }
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...INK); doc.text("Relatório Financeiro", W - M, 19, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...GRAY);
  doc.text(`Período: ${br(de)} a ${br(ate)}`, W - M, 25, { align: "right" }); doc.text(`Emitido em ${emit}`, W - M, 30, { align: "right" });
  doc.setDrawColor(...INK); doc.setLineWidth(0.7); doc.line(M, 35, W - M, 35);
  let y = 44;

  // ---- cartões de resumo
  const cw = (W - 2 * M - 8) / 3;
  ([["Receitas", rec, INK], ["Despesas", des, RED], ["Resultado do período", res, res < 0 ? RED : INK]] as [string, number, RGB][]).forEach(([l, v, c], i) => {
    const x = M + i * (cw + 4); doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.setFillColor(...SOFT); doc.roundedRect(x, y, cw, 22, 2, 2, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...GRAY); doc.text(l.toUpperCase(), x + 4, y + 7);
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(...c); doc.text(brl(v), x + 4, y + 16);
  });
  y += 30;

  const base = { theme: "grid" as const, rowPageBreak: "avoid" as const, styles: { fontSize: 9, cellPadding: 2.2, lineColor: LINE, lineWidth: 0.1, textColor: INK, font: "helvetica" },
    headStyles: { fillColor: HEAD, textColor: [255, 255, 255] as RGB, fontStyle: "bold" as const }, alternateRowStyles: { fillColor: SOFT },
    footStyles: { fillColor: [235, 235, 235] as RGB, textColor: INK, fontStyle: "bold" as const }, margin: { left: M, right: M, top: 24, bottom: 20 } };
  const title = (t: string) => {
    if (y > 255) { doc.addPage(); y = 24; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(t, M, y); y += 3;
  };
  // alinha cabeçalho e rodapé da tabela junto com a coluna (o autotable só alinha o corpo)
  const al = (d: any, right: number[], center: number[] = []) => { if (d.section === "body") return; if (right.includes(d.column.index)) d.cell.styles.halign = "right"; if (center.includes(d.column.index)) d.cell.styles.halign = "center"; };
  const after = () => { y = (doc as any).lastAutoTable.finalY + 10; };

  // ---- posição de caixa
  title("Posição de caixa");
  autoTable(doc, { ...base, startY: y, head: [["Descrição", "Valor"]], body: [["Saldo anterior ao período", brl(prior)], ["Resultado do período (receitas - despesas)", brl(res)]], foot: [["Saldo ao final do período", brl(final)]], showFoot: "lastPage",
    columnStyles: { 1: { halign: "right", cellWidth: 45 } }, didParseCell: (d: any) => al(d, [1]) }); after();

  if (rows.length === 0) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...GRAY); doc.text("Nenhuma movimentação registrada no período selecionado.", M, y);
    y += 10;
  } else {
    // ---- por categoria
    const cat = new Map<string, { type: string; name: string; n: number; total: number }>();
    rows.forEach((r) => { const name = r.category ?? "Sem categoria"; const k = `${r.type}|${name}`; const c = cat.get(k) ?? { type: r.type, name, n: 0, total: 0 }; c.n++; c.total += Number(r.amount); cat.set(k, c); });
    const cats = [...cat.values()].sort((a, b) => (a.type === b.type ? b.total - a.total : a.type === "receita" ? -1 : 1));
    title("Resumo por categoria");
    autoTable(doc, { ...base, startY: y, head: [["Categoria", "Tipo", "Lançamentos", "Total"]], body: cats.map((c) => [c.name, c.type === "receita" ? "Receita" : "Despesa", c.n, brl(c.total)]),
      columnStyles: { 2: { halign: "center", cellWidth: 28 }, 3: { halign: "right", cellWidth: 40 } },
      didParseCell: (d: any) => { al(d, [3], [2]); if (d.section === "body" && d.column.index === 3 && cats[d.row.index].type === "despesa") d.cell.styles.textColor = RED; } }); after();

    // ---- por mês (quando o período tem mais de um mês)
    const mo = new Map<string, { r: number; d: number }>();
    rows.forEach((r) => { const k = r.occurred_on.slice(0, 7); const m = mo.get(k) ?? { r: 0, d: 0 }; if (r.type === "receita") m.r += Number(r.amount); else m.d += Number(r.amount); mo.set(k, m); });
    if (mo.size > 1) {
      const ms = [...mo.entries()].sort(([a], [b]) => a.localeCompare(b));
      title("Resumo mensal");
      autoTable(doc, { ...base, startY: y, head: [["Mês", "Receitas", "Despesas", "Resultado"]], body: ms.map(([k, m]) => [monthLabel(k), brl(m.r), brl(m.d), brl(m.r - m.d)]),
        foot: [["Total do período", brl(rec), brl(des), brl(res)]], showFoot: "lastPage", columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
        didParseCell: (d: any) => { al(d, [1, 2, 3]); if (d.section === "body" && d.column.index === 3 && ms[d.row.index][1].r - ms[d.row.index][1].d < 0) d.cell.styles.textColor = RED; } }); after();
    }

    // ---- movimentações
    const list = [...rows].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
    title("Movimentações");
    autoTable(doc, { ...base, startY: y, head: [["Data", "Tipo", "Categoria", "Descrição", "Valor"]],
      body: list.map((r) => [br(r.occurred_on), r.type === "receita" ? "Receita" : "Despesa", r.category ?? "-", r.description ?? "", (r.type === "despesa" ? "- " : "") + brl(Number(r.amount))]),
      foot: [["", "", "", "Resultado do período", brl(res)]], showFoot: "lastPage",
      columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 20 }, 2: { cellWidth: 34 }, 4: { halign: "right", cellWidth: 34 } },
      didParseCell: (d: any) => { al(d, [4]); if (d.section === "body" && d.column.index === 4 && list[d.row.index].type === "despesa") d.cell.styles.textColor = RED; } }); after();
  }

  // ---- assinaturas
  if (y > 240) { doc.addPage(); y = 24; }
  y += 18; doc.setDrawColor(...INK); doc.setLineWidth(0.3);
  doc.line(M, y, M + 75, y); doc.line(W - M - 75, y, W - M, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...GRAY);
  doc.text("Responsável financeiro", M + 37.5, y + 5, { align: "center" }); doc.text("Pastor / Presidente", W - M - 37.5, y + 5, { align: "center" });

  // ---- cabeçalho curto (páginas 2+) e rodapé (todas)
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    if (p > 1) {
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...INK); doc.text("Recomeçar Church", M, 13);
      doc.setFont("helvetica", "normal"); doc.setTextColor(...GRAY); doc.text(`Relatório Financeiro  |  ${br(de)} a ${br(ate)}`, W - M, 13, { align: "right" });
      doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.line(M, 16, W - M, 16);
    }
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, 282, W - M, 282);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...GRAY);
    doc.text("Recomeçar Church  |  Relatório financeiro  |  Documento de uso interno", M, 287); doc.text(`Página ${p} de ${n}`, W - M, 287, { align: "right" });
  }
  doc.save(`relatorio-financeiro_${de}_a_${ate}.pdf`);
}
