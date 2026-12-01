import Link from "next/link";
import { type ReactNode } from "react";
export const Field = ({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) => <div className={full ? "sm:col-span-2" : ""}><label className="label">{label}</label>{children}</div>;
export const Check = ({ name, label, def }: { name: string; label: string; def?: boolean }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={def} className="h-4 w-4 accent-[#262626]" />{label}</label>;
export const Header = ({ title, newHref, editing }: { title: string; newHref: string; editing: boolean }) => (
  <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{title}</h1>
    {editing ? <Link href={newHref.split("?")[0]} className="btn-ghost">Cancelar</Link> : <Link href={newHref} className="btn">Adicionar</Link>}</div>);
export const VisibilityField = ({ def }: { def?: string }) => (
  <Field label="Quem pode ver" full><select name="visibility" defaultValue={def ?? "membros"} className="input">
    <option value="membros">Todos os membros — aparece no portal e notifica</option>
    <option value="link">Somente com o link — escondido dos membros (abre sem login)</option></select></Field>);
