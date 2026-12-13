// PDF formal (A4) para os relatórios do painel: logo, cartões de indicadores, tabelas, assinaturas e rodapé. Roda no navegador.
export type ReportSection = { heading: string; head: string[]; rows: (string | number)[][]; foot?: (string | number)[] };
export type ReportSpec = { title: string; subtitle?: string; file: string; summary?: [string, string | number][]; sections: ReportSection[]; signatures?: [string, string] };
type RGB = [number, number, number];
const INK: RGB = [17, 17, 17], GRAY: RGB = [105, 105, 105], LINE: RGB = [205, 205, 205], SOFT: RGB = [245, 245, 245], HEAD: RGB = [38, 38, 38];
const TZ = "America/Sao_Paulo"; const M = 15; const W = 210;

// Número, valor em reais ("1.250,00", "R$ 50,00"), porcentagem ("+3,2%") ou traço: a coluna inteira fica alinhada à direita.
const isNumLike = (v: string | number) => typeof v === "number" || /^[−+-]?\s*(R\$[\s\u00a0]*)?[\d.,]+\s*(%|p\.p\.)?$/.test(String(v)) || /^[-–—]$/.test(String(v));

async function loadLogo(): Promise<string | null> {
  try {
    const blob = await (await fetch("/logo-dark.png")).blob();
    return await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("logo")); r.readAsDataURL(blob); });
  } catch { return null; }
}

export async function buildReportPdf(spec: ReportSpec) {
  const { jsPDF } = await import("jspdf"); const autoTable = (await import("jspdf-autotable")).default;
  const logo = await loadLogo(); const doc = new jsPDF({ unit: "mm", format: "a4" });
  const emit = new Date().toLocaleString("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });

  // ---- cabeçalho da primeira página
  if (logo) doc.addImage(logo, "PNG", M, 12, 52, 52 * 341 / 925); else { doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...INK); doc.text("Recomeçar Church", M, 24); }
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...INK); doc.text(spec.title, W - M, 19, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...GRAY);
  if (spec.subtitle) doc.text(spec.subtitle, W - M, 25, { align: "right" });
  doc.text(`Emitido em ${emit}`, W - M, spec.subtitle ? 30 : 25, { align: "right" });
  doc.setDrawColor(...INK); doc.setLineWidth(0.7); doc.line(M, 35, W - M, 35);
  let y = 44;

  // ---- cartões de indicadores (até 4 por linha)
  const S = spec.summary ?? [];
  if (S.length) {
    const per = Math.min(S.length, 4); const gap = 4; const cw = (W - 2 * M - gap * (per - 1)) / per;
    S.forEach(([l, v], i) => {
      const row = Math.floor(i / per); const x = M + (i % per) * (cw + gap); const yy = y + row * 26;
      doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.setFillColor(...SOFT); doc.roundedRect(x, yy, cw, 22, 2, 2, "FD");
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...GRAY); doc.text(doc.splitTextToSize(l.toUpperCase(), cw - 8)[0], x + 4, yy + 7);
      doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...INK); doc.text(String(v), x + 4, yy + 16);
    });
    y += Math.ceil(S.length / per) * 26 + 6;
  }

  const base = { theme: "grid" as const, rowPageBreak: "avoid" as const, styles: { fontSize: 9, cellPadding: 2.2, lineColor: LINE, lineWidth: 0.1, textColor: INK, font: "helvetica" },
    headStyles: { fillColor: HEAD, textColor: [255, 255, 255] as RGB, fontStyle: "bold" as const }, alternateRowStyles: { fillColor: SOFT },
    footStyles: { fillColor: [235, 235, 235] as RGB, textColor: INK, fontStyle: "bold" as const }, margin: { left: M, right: M, top: 24, bottom: 20 } };

  for (const s of spec.sections) {
    if (y > 250) { doc.addPage(); y = 24; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(s.heading, M, y);
    // colunas só com números ficam alinhadas à direita (cabeçalho e rodapé junto)
    const num = s.head.map((_, c) => s.rows.length > 0 && s.rows.every((r) => isNumLike(r[c])));
    autoTable(doc, { ...base, startY: y + 3, head: [s.head], body: s.rows.map((r) => r.map(String)), ...(s.foot ? { foot: [s.foot.map(String)], showFoot: "lastPage" as const } : {}),
      columnStyles: Object.fromEntries(num.map((n, c) => [c, n ? { halign: "right" as const } : {}])),
      didParseCell: (d: any) => { if (d.section !== "body" && num[d.column.index]) d.cell.styles.halign = "right"; } });
    y = (doc as any).lastAutoTable.finalY + 10;
  }

  // ---- assinaturas
  if (y > 240) { doc.addPage(); y = 24; }
  y += 18; const [a, b] = spec.signatures ?? ["Secretaria", "Pastor / Presidente"];
  doc.setDrawColor(...INK); doc.setLineWidth(0.3); doc.line(M, y, M + 75, y); doc.line(W - M - 75, y, W - M, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...GRAY);
  doc.text(a, M + 37.5, y + 5, { align: "center" }); doc.text(b, W - M - 37.5, y + 5, { align: "center" });

  // ---- cabeçalho curto (páginas 2+) e rodapé (todas)
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    if (p > 1) {
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...INK); doc.text("Recomeçar Church", M, 13);
      doc.setFont("helvetica", "normal"); doc.setTextColor(...GRAY); doc.text(spec.subtitle ? `${spec.title}  |  ${spec.subtitle}` : spec.title, W - M, 13, { align: "right" });
      doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.line(M, 16, W - M, 16);
    }
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, 282, W - M, 282);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...GRAY);
    doc.text(`Recomeçar Church  |  ${spec.title}  |  Documento de uso interno`, M, 287); doc.text(`Página ${p} de ${n}`, W - M, 287, { align: "right" });
  }
  doc.save(spec.file);
}
