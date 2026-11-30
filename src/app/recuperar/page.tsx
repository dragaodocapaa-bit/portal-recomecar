"use client";
import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
export default function Page() {
  const [sent, setSent] = useState(false); const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setLoading(true); setErr("");
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/redefinir` });
    setLoading(false); if (error) setErr("Não foi possível enviar agora. Tente novamente em instantes."); else setSent(true);
  }
  return (
    <AuthFrame title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha.">
      {sent ? <p className="rounded-xl bg-pine-soft p-4 text-pine-dark">Se esse e-mail estiver cadastrado, o link já está a caminho. Verifique também o spam.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" required className="input" /></div>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
          <button className="btn w-full" disabled={loading}>Enviar link</button>
        </form>)}
      <Link href="/login" className="mt-5 block text-center text-sm font-semibold text-pine">Voltar ao login</Link>
    </AuthFrame>
  );
}
