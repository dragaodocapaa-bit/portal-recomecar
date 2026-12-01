import { Pin } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Empty } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */
export default async function Page({ searchParams }: { searchParams: { cat?: string } }) {
  const { sb } = await requireUser(); const now = new Date().toISOString();
  let q = sb.from("announcements").select("*").eq("visibility", "membros").lte("published_at", now).or(`expires_at.is.null,expires_at.gt.${now}`).order("pinned", { ascending: false }).order("published_at", { ascending: false });
  if (searchParams.cat) q = q.eq("category", searchParams.cat);
  const { data } = await q; const cats = ["Importante", "Geral", "Ministério", "Programação", "Reuniões", "Informações"];
  return (
    <div className="space-y-5">
      <h1 className="text-3xl">Mural de Avisos</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">{[["", "Todos"], ...cats.map((c) => [c, c])].map(([v, l]) => <a key={v} href={v ? `?cat=${v}` : "?"} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${(searchParams.cat ?? "") === v ? "border-pine bg-pine text-white" : "border-line bg-white"}`}>{l}</a>)}</div>
      {(data ?? []).length === 0 ? <Empty title="Nenhum aviso" hint="Quando houver comunicados, eles aparecem aqui." /> :
        <div className="space-y-4">{data!.map((a) => (
          <article key={a.id} className={`card overflow-hidden ${a.priority === "urgente" ? "!border-red-300 ring-2 ring-red-100" : a.priority === "importante" ? "!border-dawn" : ""}`}>
            {a.image_url && <img src={a.image_url} alt="" loading="lazy" className="max-h-64 w-full object-cover" />}
            <div className="p-5"><div className="mb-2 flex flex-wrap items-center gap-2">
              {a.pinned && <span className="chip"><Pin size={12} className="mr-1" />Fixado</span>}<span className="chip">{a.category}</span>
              {a.priority !== "normal" && <span className={`chip ${a.priority === "urgente" ? "!bg-red-100 !text-red-800" : "!bg-dawn/25 !text-ink"}`}>{a.priority === "urgente" ? "Urgente" : "Importante"}</span>}
              <span className="ml-auto text-xs text-ink/50">{fmtDate(a.published_at)}</span></div>
              <h2 className="text-xl">{a.title}</h2><p className="mt-1 whitespace-pre-line text-ink/75">{a.body}</p></div>
          </article>))}</div>}
    </div>
  );
}
