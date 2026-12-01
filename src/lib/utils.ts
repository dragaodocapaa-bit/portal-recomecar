import type React from "react";
const TZ = "America/Sao_Paulo";
export const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
export const fmtDate = (d: string | Date, o: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) => new Date(d).toLocaleDateString("pt-BR", { timeZone: TZ, ...o });
export const fmtTime = (d: string | Date) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// datetime-local (horário de Brasília) -> ISO
export const brtToIso = (v: string) => new Date(v + ":00-03:00").toISOString();
export const isoToBrtInput = (iso?: string | null) => {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  return p.replace(" ", "T");
};
export const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase();
export const brtParts = (iso: string | Date) => {
  const [y, m, d] = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date(iso)).split("-").map(Number);
  return { y, m, d, key: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
};
export const nowBrt = () => brtParts(new Date());
export const accentStyle = (hex?: string | null): React.CSSProperties => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  return m ? ({ "--accent": `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}` } as React.CSSProperties) : {};
};

// Criança = menor de 12 anos (mesma regra do cadastro e do banco) ou conta com e-mail de responsável
export const isChildProfile = (p: { guardian_email?: string | null; birth_date?: string | null }) => {
  if (p.guardian_email) return true;
  if (!p.birth_date) return false;
  const lim = new Date(); lim.setFullYear(lim.getFullYear() - 12);
  return new Date(p.birth_date + "T12:00:00") > lim;
};
