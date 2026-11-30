"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
import { registerAccount } from "@/app/actions";

// Criança = menor de 12 anos (mesma regra do servidor e do banco)
const isChild = (bd: string) => { const d = new Date(bd + "T12:00:00"); if (!bd || isNaN(+d)) return false; const lim = new Date(); lim.setFullYear(lim.getFullYear() - 12); return d > lim; };

export default function Page() {
  const router = useRouter(); const sb = supabaseBrowser();
  const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ email: string; loginEmail: string; child: boolean } | null>(null);
  const [p, setP] = useState({ full_name: "", email: "", password: "", birth_date: "", gender: "", phone: "", address: "", cep: "", city: "", state: "" });
  const [file, setFile] = useState<File | null>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });
  const child = isChild(p.birth_date);

  async function cep(v: string) {
    const d = v.replace(/\D/g, ""); setP((x) => ({ ...x, cep: v }));
    if (d.length === 8) { try { const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json(); if (!r.erro) setP((x) => ({ ...x, cep: v, address: x.address || `${r.logradouro}${r.bairro ? ", " + r.bairro : ""}`, city: r.localidade, state: r.uf })); } catch {} }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (p.password.length < 8) return setErr("A senha precisa ter ao menos 8 caracteres.");
    if (!child && !p.gender) return setErr("Informe o sexo (masculino ou feminino).");
    setLoading(true);
    try {
      let avatar_url = "";
      if (file) {
        if (file.size > 2 * 1024 * 1024) throw new Error("A foto deve ter no máximo 2 MB.");
        const path = `signup/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
        const { error } = await sb.storage.from("avatars").upload(path, file, { contentType: file.type });
        if (error) throw new Error("Não foi possível enviar a foto. Use JPG, PNG ou WebP.");
        avatar_url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      }
      const r = await registerAccount({ origin: location.origin, ...p, avatar_url });
      if (r.error) throw new Error(r.error);
      if (r.signedIn) { router.push("/dashboard"); router.refresh(); } else setDone({ email: p.email, loginEmail: r.loginEmail ?? p.email, child: !!r.child });
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }

  if (done) return (
    <AuthFrame title="Confirme seu e-mail" subtitle="Quase lá!">
      <p className="rounded-xl bg-pine-soft p-4 text-pine-dark">Enviamos um link de confirmação para <b>{done.email}</b>. Clique nele para ativar a conta e depois faça login. Por segurança, o acesso ao portal é liberado depois que a administração da igreja aprovar o cadastro.</p>
      {done.child && <p className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">Este é um cadastro de <b>criança</b>. Para entrar no portal, use este e-mail de acesso (ele chega na mesma caixa de entrada do responsável): <b className="break-all">{done.loginEmail}</b></p>}
      <Link href="/login" className="btn mt-5 w-full">Ir para o login</Link>
    </AuthFrame>);

  return (
    <AuthFrame wide title="Criar conta" subtitle="Cadastro individual">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Nome completo</label><input required minLength={3} value={p.full_name} onChange={set("full_name")} className="input" autoComplete="name" /></div>
        <div><label className="label">Data de nascimento</label><input required type="date" max={new Date().toISOString().slice(0, 10)} value={p.birth_date} onChange={set("birth_date")} className="input" /></div>
        <div><label className="label">Sexo</label>
          <select required={!child} value={p.gender} onChange={set("gender")} className="input"><option value="">Selecione</option><option value="M">Masculino</option><option value="F">Feminino</option></select></div>
        {child && <p className="rounded-xl bg-pine-soft p-3 text-sm text-pine-dark sm:col-span-2">Cadastro de <b>criança</b> (menor de 12 anos): informe abaixo o <b>e-mail do responsável</b>. Pode ser o mesmo e-mail que o responsável já usa na própria conta.</p>}
        <div><label className="label">{child ? "E-mail do responsável" : "E-mail"}</label><input required type="email" value={p.email} onChange={set("email")} className="input" autoComplete="email" /></div>
        <div><label className="label">{child ? "Senha da criança" : "Senha"}</label><input required type="password" minLength={8} value={p.password} onChange={set("password")} className="input" autoComplete="new-password" /></div>
        <div><label className="label">{child ? "Telefone do responsável" : "Telefone / WhatsApp"}</label><input required type="tel" value={p.phone} onChange={set("phone")} className="input" placeholder="(31) 99999-9999" /></div>
        <div><label className="label">CEP</label><input required value={p.cep} onChange={(e) => cep(e.target.value)} className="input" placeholder="00000-000" /></div>
        <div className="sm:col-span-2"><label className="label">Endereço completo</label><input required value={p.address} onChange={set("address")} className="input" placeholder="Rua, número, bairro" /></div>
        <div><label className="label">Cidade</label><input required value={p.city} onChange={set("city")} className="input" /></div>
        <div><label className="label">Estado</label><input required maxLength={2} value={p.state} onChange={(e) => setP({ ...p, state: e.target.value.toUpperCase() })} className="input" placeholder="MG" /></div>
        <div className="sm:col-span-2"><label className="label">Foto de perfil (opcional, até 2 MB)</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-pine-soft file:px-3 file:py-1 file:text-sm file:font-semibold file:text-pine-dark" /></div>
        {err && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{err}</p>}
        <button className="btn sm:col-span-2" disabled={loading}>{loading && <Loader2 size={16} className="animate-spin" />}Criar conta</button>
        <p className="text-center text-sm sm:col-span-2">Já tem conta? <Link href="/login" className="font-semibold text-pine">Entrar</Link></p>
      </form>
    </AuthFrame>
  );
}
