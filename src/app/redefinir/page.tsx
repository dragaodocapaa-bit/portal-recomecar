"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
export default function Page() {
  const router = useRouter(); const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const fd = new FormData(e.currentTarget); const p = String(fd.get("p")), c = String(fd.get("c"));
    if (p.length < 8) return setErr("A senha precisa ter ao menos 8 caracteres."); if (p !== c) return setErr("As senhas não coincidem.");
    const { error } = await supabaseBrowser().auth.updateUser({ password: p });
    if (error) return setErr("Não foi possível alterar a senha. Peça um novo link."); router.push("/dashboard"); router.refresh();
  }
  return (
    <AuthFrame title="Nova senha" subtitle="Escolha uma senha com pelo menos 8 caracteres.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Nova senha</label><input name="p" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
        <div><label className="label">Confirmar senha</label><input name="c" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}<button className="btn w-full">Salvar nova senha</button>
      </form>
    </AuthFrame>
  );
}
