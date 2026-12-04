"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
import { Suspense } from "react";

function Form() {
  const router = useRouter(); const sp = useSearchParams();
  const [err, setErr] = useState(sp.get("erro") === "link" ? "O link expirou ou é inválido. Peça um novo." : "");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(""); setLoading(true);
    const fd = new FormData(e.currentTarget);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: String(fd.get("email")).trim(), password: String(fd.get("password")) });
    setLoading(false);
    if (error) return setErr(error.message.includes("Email not confirmed") ? "Seu acesso ainda não foi liberado. Confirme seu e-mail (veja sua caixa de entrada)." : "E-mail ou senha incorretos.");
    try { sessionStorage.setItem("rc-welcome", "1"); } catch {}
    const next = sp.get("next"); router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard"); router.refresh();
  }
  return (
    <AuthFrame title="Entrar" subtitle="Acesse o portal da sua igreja.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Senha</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
        <button className="btn w-full" disabled={loading}>{loading && <Loader2 size={16} className="animate-spin" />}Entrar</button>
        <div className="flex justify-between text-sm"><Link href="/recuperar" className="font-semibold text-pine">Esqueci minha senha</Link><Link href="/cadastro" className="font-semibold text-pine">Criar conta</Link></div>
      </form>
    </AuthFrame>
  );
}
export default function Page() { return <Suspense><Form /></Suspense>; }
