"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
import { registerAccount } from "@/app/actions";

type Mem = { full_name: string; birth_date: string; relationship: string; phone: string; email: string; password: string; is_child: boolean };
const REL = ["Cônjuge", "Pai", "Mãe", "Filho", "Filha", "Outro"];
const empty = (): Mem => ({ full_name: "", birth_date: "", relationship: "Filho", phone: "", email: "", password: "", is_child: false });

export default function Page() {
  const router = useRouter();
  const [step, setStep] = useState(1); const [err, setErr] = useState(""); const [loading, setLoading] = useState(false); const [done, setDone] = useState(false); const [warn, setWarn] = useState<string[]>([]);
  const [p, setP] = useState({ full_name: "", email: "", password: "", birth_date: "", phone: "", address: "", cep: "", city: "", state: "" });
  const [file, setFile] = useState<File | null>(null);
  const [wantsFamily, setWantsFamily] = useState<boolean | null>(null);
  const [fam, setFam] = useState({ name: "", phone: "", address: "" });
  const [members, setMembers] = useState<Mem[]>([]);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  async function cep(v: string) {
    const d = v.replace(/\D/g, ""); setP((x) => ({ ...x, cep: v }));
    if (d.length === 8) { try { const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json(); if (!r.erro) setP((x) => ({ ...x, cep: v, address: x.address || `${r.logradouro}${r.bairro ? ", " + r.bairro : ""}`, city: r.localidade, state: r.uf })); } catch {} }
  }
  function next1(e: React.FormEvent) { e.preventDefault(); setErr(""); if (p.password.length < 8) return setErr("A senha precisa ter ao menos 8 caracteres."); setStep(2); }
  async function finish(familyChoice: boolean) {
    setErr(""); setLoading(true);
    try {
      const sb = supabaseBrowser();
      let avatar_url = "";
      if (file) {
        if (file.size > 2 * 1024 * 1024) throw new Error("A foto deve ter no máximo 2 MB.");
        const path = `signup/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
        const { error } = await sb.storage.from("avatars").upload(path, file, { contentType: file.type });
        if (error) throw new Error("Não foi possível enviar a foto. Use JPG, PNG ou WebP.");
        avatar_url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      }
      if (familyChoice) {
        const r = await registerAccount({ origin: location.origin, guardian: { ...p, avatar_url }, family: { name: fam.name, phone: fam.phone, address: fam.address }, members: members.filter((m) => m.full_name.trim()) });
        if (r.error) throw new Error(r.error);
        if (r.warnings?.length) { setWarn(r.warnings); setDone(true); return; }
        if (r.signedIn) { router.push("/dashboard"); router.refresh(); } else setDone(true);
        return;
      }
      const { data, error } = await sb.auth.signUp({ email: p.email.trim(), password: p.password, options: { emailRedirectTo: `${location.origin}/auth/callback`, data: { full_name: p.full_name.trim(), birth_date: p.birth_date, phone: p.phone, address: p.address, cep: p.cep, city: p.city, state: p.state, avatar_url } } });
      if (error) throw new Error(error.message.includes("registered") ? "Este e-mail já está cadastrado." : error.message);
      if (data.session) { router.push("/dashboard"); router.refresh(); } else setDone(true);
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  if (done) return <AuthFrame title="Confirme seu e-mail" subtitle="Quase lá!">{warn.length > 0 && <div className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800"><p className="font-semibold">Sua conta foi criada, mas:</p><ul className="list-disc pl-5">{warn.map((w) => <li key={w}>{w}</li>)}</ul></div>}<p className="rounded-xl bg-pine-soft p-4 text-pine-dark">Enviamos um link de confirmação para <b>{p.email}</b>. Clique nele para ativar sua conta e depois faça login. Por segurança, o acesso ao portal é liberado depois que a administração da igreja aprovar seu cadastro.</p><Link href="/login" className="btn mt-5 w-full">Ir para o login</Link></AuthFrame>;

  return (
    <AuthFrame wide title="Criar conta" subtitle={`Etapa ${step} de ${wantsFamily ? 3 : 2}`}>
      {step === 1 && (
        <form onSubmit={next1} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Nome completo</label><input required minLength={3} value={p.full_name} onChange={set("full_name")} className="input" autoComplete="name" /></div>
          <div><label className="label">E-mail</label><input required type="email" value={p.email} onChange={set("email")} className="input" autoComplete="email" /></div>
          <div><label className="label">Senha</label><input required type="password" minLength={8} value={p.password} onChange={set("password")} className="input" autoComplete="new-password" /></div>
          <div><label className="label">Data de nascimento</label><input required type="date" max={new Date().toISOString().slice(0, 10)} value={p.birth_date} onChange={set("birth_date")} className="input" /></div>
          <div><label className="label">Telefone / WhatsApp</label><input required type="tel" value={p.phone} onChange={set("phone")} className="input" placeholder="(31) 99999-9999" /></div>
          <div><label className="label">CEP</label><input required value={p.cep} onChange={(e) => cep(e.target.value)} className="input" placeholder="00000-000" /></div>
          <div className="sm:col-span-2"><label className="label">Endereço completo</label><input required value={p.address} onChange={set("address")} className="input" placeholder="Rua, número, bairro" /></div>
          <div><label className="label">Cidade</label><input required value={p.city} onChange={set("city")} className="input" /></div>
          <div><label className="label">Estado</label><input required maxLength={2} value={p.state} onChange={(e) => setP({ ...p, state: e.target.value.toUpperCase() })} className="input" placeholder="MG" /></div>
          <div className="sm:col-span-2"><label className="label">Foto de perfil (opcional, até 2 MB)</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-pine-soft file:px-3 file:py-1 file:text-sm file:font-semibold file:text-pine-dark" /></div>
          {err && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{err}</p>}
          <button className="btn sm:col-span-2">Continuar</button>
          <p className="text-center text-sm sm:col-span-2">Já tem conta? <Link href="/login" className="font-semibold text-pine">Entrar</Link></p>
        </form>)}
      {step === 2 && (
        <div className="space-y-3">
          <p className="font-display text-xl">Você faz parte de uma família que deseja cadastrar?</p>
          <button className="card w-full p-4 text-left transition hover:border-pine" onClick={() => { setWantsFamily(true); setFam({ name: `Família ${p.full_name.trim().split(" ").slice(-1)[0]}`, phone: p.phone, address: p.address }); setStep(3); }}><b>Sim, quero cadastrar minha família</b><span className="block text-sm text-ink/60">Você será o responsável familiar e poderá adicionar os integrantes.</span></button>
          <button disabled={loading} className="card w-full p-4 text-left transition hover:border-pine" onClick={() => { setWantsFamily(false); finish(false); }}>{loading ? <Loader2 className="animate-spin" /> : <><b>Não, somente meu cadastro individual</b><span className="block text-sm text-ink/60">Você poderá criar uma família depois, se quiser.</span></>}</button>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
          <button className="btn-ghost" onClick={() => setStep(1)}>Voltar</button>
        </div>)}
      {step === 3 && (
        <form onSubmit={(e) => { e.preventDefault(); finish(true); }} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Nome da família</label><input required value={fam.name} onChange={(e) => setFam({ ...fam, name: e.target.value })} className="input" /></div>
            <div><label className="label">Responsável familiar</label><input readOnly value={p.full_name} className="input bg-mist" /></div>
            <div><label className="label">Telefone de contato</label><input value={fam.phone} onChange={(e) => setFam({ ...fam, phone: e.target.value })} className="input" /></div>
            <div><label className="label">Endereço familiar</label><input value={fam.address} onChange={(e) => setFam({ ...fam, address: e.target.value })} className="input" /></div>
          </div>
          <p className="text-sm text-ink/70">A foto do responsável identifica a família. Integrantes: <b>{members.length + 1}</b> (contando você). Cada integrante já entra na família com o e-mail e a senha que você cadastrar aqui (criança não precisa). Só o seu e-mail precisa ser confirmado: o acesso deles é liberado depois disso e da aprovação da administração.</p>
          {members.map((m, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
              <input required placeholder="Nome completo" value={m.full_name} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, full_name: e.target.value } : x))} className="input" />
              <select value={m.relationship} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, relationship: e.target.value } : x))} className="input">{REL.map((r) => <option key={r}>{r}</option>)}</select>
              <input required type="date" value={m.birth_date} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, birth_date: e.target.value } : x))} className="input" />
              <input placeholder="Telefone (opcional)" value={m.phone} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, phone: e.target.value } : x))} className="input" />
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={m.is_child} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, is_child: e.target.checked } : x))} className="h-4 w-4 accent-[#262626]" />É criança (não precisa de e-mail nem senha)</label>
              {!m.is_child && <>
                <input required type="email" autoComplete="off" placeholder="E-mail do integrante no portal" value={m.email} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, email: e.target.value } : x))} className="input" />
                <input required type="password" minLength={8} autoComplete="new-password" placeholder="Senha do integrante (mín. 8)" value={m.password} onChange={(e) => setMembers(members.map((x, j) => j === i ? { ...x, password: e.target.value } : x))} className="input" />
              </>}
              <button type="button" className="btn-danger sm:col-span-2" onClick={() => setMembers(members.filter((_, j) => j !== i))}><Trash2 size={15} />Remover integrante</button>
            </div>))}
          <button type="button" className="btn-ghost" onClick={() => setMembers([...members, empty()])}><Plus size={16} />Adicionar integrante</button>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
          <div className="flex gap-3"><button type="button" className="btn-ghost" onClick={() => setStep(2)}>Voltar</button><button className="btn flex-1" disabled={loading}>{loading && <Loader2 size={16} className="animate-spin" />}Concluir cadastro</button></div>
        </form>)}
    </AuthFrame>
  );
}
