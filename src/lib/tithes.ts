// Dízimos: cálculos e leitura de dados (servidor). Mês é sempre uma chave "AAAA-MM" (horário de Brasília).
import type { SupabaseClient } from "@supabase/supabase-js";
import { MONTHS, isChildProfile, nowBrt } from "./utils";

export const PERIODS = [1, 3, 6, 9, 12] as const;
export type Period = (typeof PERIODS)[number];

export const isMonthKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export const currentMonthKey = () => { const n = nowBrt(); return `${n.y}-${String(n.m).padStart(2, "0")}`; };
export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
/** Os n meses terminando em `end` (inclusive), do mais antigo ao mais novo. */
export const monthsEndingAt = (end: string, n: number) => Array.from({ length: n }, (_, i) => addMonths(end, i - (n - 1)));
export const shortLabel = (k: string) => `${MONTHS[Number(k.slice(5)) - 1].slice(0, 3)}/${k.slice(2, 4)}`;
export const longLabel = (k: string) => `${MONTHS[Number(k.slice(5)) - 1]} de ${k.slice(0, 4)}`;
export const periodLabel = (keys: string[]) => (keys.length === 1 ? longLabel(keys[0]) : `${longLabel(keys[0])} a ${longLabel(keys[keys.length - 1])}`);

/** Aceita "150", "150,50", "1.250,00", "1250.50", "R$ 1.250". Devolve NaN se não entender. */
export function parseMoney(raw: string): number {
  let v = String(raw ?? "").replace(/R\$/gi, "").replace(/\s/g, "");
  if (!v) return NaN;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return NaN;
  return Math.round(Number(v) * 100) / 100;
}
export const moneyInput = (n: number) => n.toFixed(2).replace(".", ",");

export type Member = { id: string; full_name: string; avatar_url: string | null };
export type TitheRow = { id: string; member_id: string | null; member_name: string; month: string; amount: number };
export type Dataset = { members: Member[]; tithes: TitheRow[] };

/** Membros ativos e aprovados (sem contas de criança) + dízimos de [first-1 mês, last]. */
export async function loadDataset(sb: SupabaseClient, first: string, last: string): Promise<Dataset> {
  const [mem, tit] = await Promise.all([
    sb.from("profiles").select("id,full_name,avatar_url,birth_date,guardian_email").eq("active", true).eq("status", "aprovado").order("full_name").limit(100000),
    sb.from("tithes").select("id,member_id,member_name,ref_month,amount").gte("ref_month", `${addMonths(first, -1)}-01`).lte("ref_month", `${last}-01`).limit(100000),
  ]);
  if (mem.error || tit.error) throw new Error("Não foi possível carregar os dízimos.");
  return {
    members: (mem.data ?? []).filter((p: any) => !isChildProfile(p)).map((p: any) => ({ id: p.id, full_name: p.full_name, avatar_url: p.avatar_url })),
    tithes: (tit.data ?? []).map((t: any) => ({ id: t.id, member_id: t.member_id, member_name: t.member_name, month: String(t.ref_month).slice(0, 7), amount: Number(t.amount) })),
  };
}

export type MonthStat = { key: string; label: string; total: number; payers: number; missing: number; adherence: number; avg: number; delta: number | null };

export function monthStats(ds: Dataset, keys: string[]): MonthStat[] {
  const active = new Set(ds.members.map((m) => m.id));
  const totalOf = (k: string) => ds.tithes.filter((t) => t.month === k).reduce((a, t) => a + t.amount, 0);
  return keys.map((k) => {
    const rows = ds.tithes.filter((t) => t.month === k); const total = rows.reduce((a, t) => a + t.amount, 0);
    const activePayers = rows.filter((t) => t.member_id && active.has(t.member_id)).length;
    const prev = totalOf(addMonths(k, -1));
    return { key: k, label: shortLabel(k), total, payers: rows.length, missing: ds.members.length - activePayers,
      adherence: ds.members.length ? activePayers / ds.members.length : 0, avg: rows.length ? total / rows.length : 0,
      delta: prev > 0 ? (total - prev) / prev : null };
  });
}

export type MemberLine = { id: string | null; name: string; active: boolean; byMonth: Record<string, number>; total: number; months: number };

/** Uma linha por membro ativo + uma por ex-membro/inativo que tenha dízimo no período. */
export function memberLines(ds: Dataset, keys: string[]): MemberLine[] {
  const inWin = new Set(keys); const lines = new Map<string, MemberLine>();
  for (const m of ds.members) lines.set(m.id, { id: m.id, name: m.full_name, active: true, byMonth: {}, total: 0, months: 0 });
  for (const t of ds.tithes) {
    if (!inWin.has(t.month)) continue;
    const id = t.member_id ?? `ex:${t.member_name}`;
    let l = lines.get(id); if (!l) { l = { id: t.member_id, name: t.member_name, active: false, byMonth: {}, total: 0, months: 0 }; lines.set(id, l); }
    l.byMonth[t.month] = (l.byMonth[t.month] ?? 0) + t.amount; l.total += t.amount;
  }
  for (const l of Array.from(lines.values())) l.months = Object.keys(l.byMonth).length;
  return Array.from(lines.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"));
}

export function compareMonths(ds: Dataset, a: string, b: string) {
  const [sa, sb_] = monthStats(ds, [a, b]); const set = (k: string) => new Map(ds.tithes.filter((t) => t.month === k).map((t) => [t.member_id ?? `ex:${t.member_name}`, t.member_name] as const));
  const A = set(a), B = set(b);
  return { a: sa, b: sb_, diff: sa.total - sb_.total, pct: sb_.total > 0 ? (sa.total - sb_.total) / sb_.total : null,
    onlyA: Array.from(A).filter(([k]) => !B.has(k)).map(([, n]) => n).sort((x, y) => x.localeCompare(y, "pt-BR")),
    onlyB: Array.from(B).filter(([k]) => !A.has(k)).map(([, n]) => n).sort((x, y) => x.localeCompare(y, "pt-BR")) };
}

export const pct = (v: number | null) => (v === null ? "-" : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")}%`);
export const pctPlain = (v: number) => `${Math.round(v * 100)}%`;
