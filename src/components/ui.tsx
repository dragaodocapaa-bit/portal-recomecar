"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, AlertCircle, Inbox } from "lucide-react";

type T = { id: number; msg: string; kind: "ok" | "error" };
export const toast = (msg: string, kind: "ok" | "error" = "ok") => typeof window !== "undefined" && window.dispatchEvent(new CustomEvent("rc-toast", { detail: { msg, kind } }));
export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    const h = (e: Event) => {
      const { msg, kind } = (e as CustomEvent).detail; const id = Date.now() + Math.random();
      setItems((l) => [...l, { id, msg, kind }]); setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 4500);
    };
    window.addEventListener("rc-toast", h); return () => window.removeEventListener("rc-toast", h);
  }, []);
  return (
    <div aria-live="polite" className="fixed bottom-20 left-1/2 z-[100] flex w-[92vw] max-w-sm -translate-x-1/2 flex-col gap-2 md:bottom-6 md:left-auto md:right-6 md:translate-x-0">
      {items.map((t) => (
        <div key={t.id} className={`animate-rise flex items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-soft ${t.kind === "ok" ? "border-pine/30 bg-white text-pine-dark" : "border-red-200 bg-red-50 text-red-800"}`}>
          {t.kind === "ok" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}{t.msg}
        </div>
      ))}
    </div>
  );
}

export type ActionResult = { error?: string; redirect?: string; ok?: boolean } | undefined;
function usePending() {
  const [pending, setP] = useState(false);
  const run = async (fn: () => Promise<void>) => { setP(true); try { await fn(); } catch { toast("Falha de conexão. Tente novamente.", "error"); } finally { setP(false); } };
  return [pending, run] as const;
}
const PendingCtx = createContext(false);
export function ActionForm({ action, success = "Salvo com sucesso", children, className, resetOnSuccess }: {
  action: (fd: FormData) => Promise<ActionResult>; success?: string; children: ReactNode; className?: string; resetOnSuccess?: boolean;
}) {
  const [pending, start] = usePending(); const router = useRouter();
  return (
    <PendingCtx.Provider value={pending}>
      <form className={className} onSubmit={(e) => {
        e.preventDefault(); const form = e.currentTarget; const fd = new FormData(form);
        start(async () => {
          const r = await action(fd);
          if (r && r.error) { toast(r.error, "error"); return; }
          toast(success); if (resetOnSuccess) form.reset();
          if (r && r.redirect) router.push(r.redirect);
          router.refresh();
        });
      }}>{children}</form>
    </PendingCtx.Provider>
  );
}
export function Submit({ children, className = "btn" }: { children: ReactNode; className?: string }) {
  const pending = useContext(PendingCtx);
  return <button type="submit" disabled={pending} className={className}>{pending && <Loader2 size={16} className="animate-spin" />}{children}</button>;
}
export function ConfirmButton({ action, label, message = "Tem certeza? Esta ação não pode ser desfeita.", success = "Removido", className = "btn-danger" }: {
  action: () => Promise<ActionResult>; label: ReactNode; message?: string; success?: string; className?: string;
}) {
  const [pending, start] = usePending(); const router = useRouter();
  return (
    <button type="button" disabled={pending} className={className} onClick={() => {
      if (!window.confirm(message)) return;
      start(async () => { const r = await action(); if (r && r.error) toast(r.error, "error"); else { toast(success); if (r && r.redirect) router.push(r.redirect); router.refresh(); } });
    }}>{pending ? <Loader2 size={14} className="animate-spin" /> : label}</button>
  );
}
export const Skeleton = ({ className = "h-24" }: { className?: string }) => <div className={`skel ${className}`} />;
export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-pine-soft text-pine"><Inbox size={22} /></div>
      <p className="font-display text-lg">{title}</p>{hint && <p className="max-w-sm text-sm text-ink/60">{hint}</p>}{children}
    </div>
  );
}
export function Avatar({ src, name, size = 40 }: { src?: string | null; name: string; size?: number }) {
  const ini = name.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase();
  return src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} alt={name} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="grid shrink-0 place-items-center rounded-full bg-pine-soft font-semibold text-pine-dark" style={{ width: size, height: size, fontSize: size / 2.6 }}>{ini}</span>;
}

// Selo preto bem visível, colocado NA FRENTE do nome de quem é criança
export const ChildBadge = () => <span className="mr-2 inline-block rounded-md bg-black px-2 py-0.5 align-middle text-xs font-bold uppercase tracking-wide text-white">Criança</span>;
