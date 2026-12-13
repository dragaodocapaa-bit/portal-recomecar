import Link from "next/link";
import { ChevronRight, FileImage, FileSpreadsheet, FileText, Folder, FolderOpen, Lock } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, ConfirmButton, Submit } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { createFolder, deleteFile, deleteFolder, moveFile } from "./actions";
import { DownloadButton, FileUploader } from "./FileUploader";

type FolderRow = { id: string; parent_id: string | null; name: string; finance_only: boolean };
const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`);
const iconFor = (name: string) => { const e = name.split(".").pop()?.toLowerCase() ?? ""; return ["xls", "xlsx", "csv"].includes(e) ? FileSpreadsheet : ["jpg", "jpeg", "png", "webp"].includes(e) ? FileImage : FileText; };
const Lk = () => <span className="chip !bg-mist !text-ink"><Lock size={11} className="mr-1" />Somente financeiro</span>;

export default async function Page({ searchParams }: { searchParams: { pasta?: string } }) {
  const { sb, canFinance } = await requireAdmin();
  const { data: all } = await sb.from("file_folders").select("id,parent_id,name,finance_only").order("name").limit(10000);
  const folders = (all ?? []) as FolderRow[]; const byId = new Map(folders.map((f) => [f.id, f]));
  const cur = searchParams.pasta ? byId.get(searchParams.pasta) ?? null : null;
  const crumbs: FolderRow[] = []; for (let c: FolderRow | null | undefined = cur; c; c = c.parent_id ? byId.get(c.parent_id) : null) crumbs.unshift(c);
  const subs = folders.filter((f) => (f.parent_id ?? null) === (cur?.id ?? null));
  const q = sb.from("file_items").select("id,name,size_bytes,created_at,created_by,finance_only").order("created_at", { ascending: false }).limit(1000);
  const [{ data: files }, { data: counts }] = await Promise.all([cur ? q.eq("folder_id", cur.id) : q.is("folder_id", null), sb.from("file_items").select("folder_id").limit(100000)]);
  const perFolder = new Map<string, number>(); for (const r of counts ?? []) if (r.folder_id) perFolder.set(r.folder_id, (perFolder.get(r.folder_id) ?? 0) + 1);
  const authorIds = Array.from(new Set((files ?? []).map((f) => f.created_by).filter(Boolean))) as string[];
  const { data: authors } = authorIds.length ? await sb.from("profiles").select("id,full_name").in("id", authorIds) : { data: [] as { id: string; full_name: string }[] };
  const who = new Map((authors ?? []).map((a) => [a.id, a.full_name]));
  const path = (f: FolderRow) => { const p: string[] = []; for (let x: FolderRow | undefined = f; x; x = x.parent_id ? byId.get(x.parent_id) : undefined) p.unshift(x.name); return p.join(" / "); };
  const options = folders.map((f) => ({ ...f, label: path(f) })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  const restricted = !!cur?.finance_only;

  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl">Arquivos</h1><p className="text-sm text-ink/60">Guarde aqui os relatórios exportados (financeiro, membros, dízimos…) e outros documentos da administração. Só administradores têm acesso.</p></div>

      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1 text-sm">
        <Link href="/admin/arquivos" className={`flex items-center gap-1 rounded-lg px-2 py-1 font-semibold hover:bg-pine-soft ${!cur ? "text-pine" : "text-ink/70"}`}><FolderOpen size={16} />Arquivos</Link>
        {crumbs.map((c, i) => <span key={c.id} className="flex items-center gap-1"><ChevronRight size={14} className="text-ink/40" /><Link href={`?pasta=${c.id}`} className={`inline-block max-w-[11rem] truncate rounded-lg px-2 py-1 align-bottom hover:bg-pine-soft ${i === crumbs.length - 1 ? "font-semibold text-pine" : "text-ink/70"}`}>{c.name}</Link></span>)}
      </nav>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <section className="card p-5"><h2 className="mb-3 text-lg">Nova pasta {cur ? <span className="text-sm font-normal text-ink/60">dentro de “{cur.name}”</span> : null}</h2>
          <ActionForm action={createFolder} success="Pasta criada" resetOnSuccess className="space-y-3">
            <input type="hidden" name="parent_id" value={cur?.id ?? ""} />
            <input name="name" required maxLength={80} placeholder="Ex.: Financeiro 2026" className="input" aria-label="Nome da pasta" />
            {canFinance && !restricted && <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="finance_only" className="mt-1" /><span>Somente financeiro <span className="text-ink/60">(só administradores com permissão financeira veem esta pasta e o que estiver dentro)</span></span></label>}
            {restricted && <p className="text-xs text-ink/60"><Lock size={12} className="mr-1 inline" />Esta pasta é restrita ao financeiro; as subpastas também serão.</p>}
            <Submit>Criar pasta</Submit></ActionForm></section>
        <FileUploader folderId={cur?.id ?? null} restricted={restricted} />
      </div>

      {subs.length > 0 && (
        <section><h2 className="mb-3 text-lg">Pastas</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{subs.map((f) => (
            <div key={f.id} className="card flex items-center gap-3 p-4">
              <Link href={`?pasta=${f.id}`} className="flex min-w-0 flex-1 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pine-soft text-pine"><Folder size={22} /></span>
                <span className="min-w-0"><span className="block truncate font-semibold">{f.name}</span><span className="block text-xs text-ink/60">{perFolder.get(f.id) ?? 0} arquivo(s){folders.some((x) => x.parent_id === f.id) ? " · tem subpastas" : ""}</span>{f.finance_only && <Lk />}</span></Link>
              <ConfirmButton action={deleteFolder.bind(null, f.id)} label="Excluir" message={`EXCLUIR a pasta “${f.name}” com tudo o que há dentro (subpastas e arquivos)? Isso não pode ser desfeito.`} success="Pasta excluída" />
            </div>))}</div></section>)}

      <section><h2 className="mb-3 text-lg">{cur ? `Arquivos em “${cur.name}”` : "Arquivos na raiz"} <span className="text-base text-ink/50">({(files ?? []).length})</span></h2>
        {(files ?? []).length === 0 ? <div className="card px-6 py-10 text-center text-sm text-ink/60">Nenhum arquivo aqui ainda. Envie um relatório usando a caixa acima.</div> : (
          <ul className="card divide-y divide-line">{(files ?? []).map((f) => { const I = iconFor(f.name); const targets = options.filter((o) => o.id !== cur?.id && (!f.finance_only || o.finance_only)); return (
            <li key={f.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-ink/70"><I size={20} /></span>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{f.name}</p>
                <p className="text-xs text-ink/60">{size(Number(f.size_bytes))} · {fmtDate(f.created_at)}{f.created_by && who.get(f.created_by) ? ` · por ${who.get(f.created_by)}` : ""}</p>{f.finance_only && <Lk />}</div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <DownloadButton id={f.id} name={f.name} />
                <details className="relative"><summary className="btn-ghost !py-2 cursor-pointer list-none">Mover</summary>
                  <div className="card z-20 p-3 shadow-lg max-sm:fixed max-sm:inset-x-3 max-sm:bottom-24 sm:absolute sm:right-0 sm:mt-2 sm:w-72">
                    <ActionForm action={moveFile} success="Arquivo movido" className="space-y-2"><input type="hidden" name="id" value={f.id} />
                      <select name="folder_id" className="input" defaultValue="" aria-label="Mover para">{!f.finance_only && cur && <option value="">Arquivos (raiz)</option>}{targets.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
                      <Submit className="btn w-full">Mover para cá</Submit></ActionForm></div></details>
                <ConfirmButton action={deleteFile.bind(null, f.id)} label="Excluir" message={`Excluir o arquivo “${f.name}”?`} success="Arquivo excluído" />
              </div></li>); })}</ul>)}</section>
    </div>);
}
