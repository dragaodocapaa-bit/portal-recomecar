"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
const tip = { borderRadius: 12, border: "1px solid #DEDEDE", fontSize: 13 };
export function MoneyBars({ data }: { data: { label: string; receita: number; despesa: number }[] }) {
  return <div className="h-72"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#DEDEDE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} width={56} /><Tooltip contentStyle={tip} formatter={(v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} /><Legend /><Bar dataKey="receita" name="Receitas" fill="#262626" radius={[6, 6, 0, 0]} /><Bar dataKey="despesa" name="Despesas" fill="#9A9A9A" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
export function SimpleBars({ data, color = "#262626", unit = "" }: { data: { label: string; value: number }[]; color?: string; unit?: string }) {
  return <div className="h-64"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#DEDEDE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} interval={0} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={32} /><Tooltip contentStyle={tip} formatter={(v: number) => `${v}${unit}`} /><Bar dataKey="value" name="Total" fill={color} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
export function GrowthLine({ data }: { data: { label: string; value: number; total: number }[] }) {
  return <div className="h-64"><ResponsiveContainer><LineChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#DEDEDE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={32} /><Tooltip contentStyle={tip} /><Legend /><Line type="monotone" dataKey="total" name="Total acumulado" stroke="#262626" strokeWidth={2.5} dot={false} /><Line type="monotone" dataKey="value" name="Novos no mês" stroke="#9A9A9A" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div>;
}
export function TitheBars({ data }: { data: { label: string; value: number; payers: number }[] }) {
  return <div className="h-72"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#DEDEDE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} interval={0} /><YAxis tick={{ fontSize: 12 }} width={60} tickFormatter={(v: number) => v.toLocaleString("pt-BR")} /><Tooltip contentStyle={tip} formatter={(v: number, _n: string, p: any) => [v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), `Total · ${p?.payload?.payers ?? 0} dizimista(s)`]} /><Bar dataKey="value" name="Total" fill="#262626" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
