"use client";
import { FileDown } from "lucide-react";
export function PdfButton({ title, sections, file }: { title: string; sections: { heading: string; head: string[]; rows: (string | number)[][] }[]; file: string }) {
  return (
    <button className="btn-ghost" onClick={async () => {
      const { jsPDF } = await import("jspdf"); const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF(); doc.setFontSize(16); doc.text(title, 14, 18); let y = 26;
      for (const s of sections) { doc.setFontSize(12); doc.text(s.heading, 14, y); autoTable(doc, { startY: y + 3, head: [s.head], body: s.rows.map((r) => r.map(String)), styles: { fontSize: 9 }, headStyles: { fillColor: [38, 38, 38] } }); y = (doc as any).lastAutoTable.finalY + 12; if (y > 260) { doc.addPage(); y = 20; } }
      doc.save(file);
    }}><FileDown size={16} />Exportar PDF</button>
  );
}
