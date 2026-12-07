import { requireUser } from "@/lib/auth";
import { ActionForm, Submit, Avatar, ChildBadge } from "@/components/ui";
import { updateProfile, changePassword } from "@/app/actions";
import { fmtDate, isChildProfile } from "@/lib/utils";
export default async function Page() {
  const { profile: p, isAdmin } = await requireUser();
  return (
    <div className="space-y-6">
      <div className="card flex items-center gap-4 p-5"><Avatar src={p.avatar_url} name={p.full_name} size={80} />
        <div className="min-w-0"><h1 className="truncate text-3xl">{isChildProfile(p) && <ChildBadge />}{p.full_name}</h1><p className="text-sm text-ink/60">{p.email}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-xs"><span className="chip">{isAdmin ? "Administrador" : "Membro"}</span>{p.guardian_email && <span className="chip">Responsável: {p.guardian_email}</span>}<span className="text-ink/50">Cadastro em {fmtDate(p.created_at)}</span></p></div></div>
      <section className="card p-5"><h2 className="mb-3 text-xl">Meus dados</h2>
        <ActionForm action={updateProfile} success="Perfil atualizado" className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Nome completo</label><input name="full_name" required minLength={3} defaultValue={p.full_name} className="input" /></div>
          <div><label className="label">Telefone / WhatsApp</label><input name="phone" defaultValue={p.phone ?? ""} className="input" /></div>
          <div><label className="label">Data de nascimento</label><input type="date" name="birth_date" defaultValue={p.birth_date ?? ""} className="input" /></div>
          <div><label className="label">Sexo</label><select name="gender" defaultValue={p.gender ?? ""} className="input"><option value="">Não informado</option><option value="M">Masculino</option><option value="F">Feminino</option></select></div>
          <div className="sm:col-span-2"><label className="label">Endereço</label><input name="address" defaultValue={p.address ?? ""} className="input" /></div>
          <div><label className="label">CEP</label><input name="cep" defaultValue={p.cep ?? ""} className="input" /></div>
          <div className="grid grid-cols-[1fr_5rem] gap-3"><div><label className="label">Cidade</label><input name="city" defaultValue={p.city ?? ""} className="input" /></div><div><label className="label">UF</label><input name="state" maxLength={2} defaultValue={p.state ?? ""} className="input" /></div></div>
          <div className="sm:col-span-2"><label className="label">Nova foto (até 2 MB)</label><input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" className="input" /></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="show_birthday" defaultChecked={p.show_birthday} className="h-4 w-4 accent-[#262626]" />Permitir que meu aniversário apareça para os membros</label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify_email" defaultChecked={p.notify_email !== false} className="h-4 w-4 accent-[#262626]" />Receber e-mails de avisos, publicações, eventos, reuniões e lembretes</label>
          <div className="sm:col-span-2"><Submit>Salvar alterações</Submit></div>
        </ActionForm></section>
      <section className="card p-5"><h2 className="mb-3 text-xl">Alterar senha</h2>
        <ActionForm action={changePassword} success="Senha alterada" resetOnSuccess className="grid gap-3 sm:grid-cols-2">
          <input type="password" name="p" minLength={8} required placeholder="Nova senha" autoComplete="new-password" className="input" /><input type="password" name="c" minLength={8} required placeholder="Confirmar senha" autoComplete="new-password" className="input" />
          <div className="sm:col-span-2"><Submit>Alterar senha</Submit></div></ActionForm></section>
    </div>);
}
