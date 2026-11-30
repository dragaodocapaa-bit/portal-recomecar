import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, ConfirmButton } from "@/components/ui";
import { addAdmin, updateAdminPerm, removeAdmin, saveSettings } from "@/app/actions";
import { fmtDate } from "@/lib/utils";
export default async function Page() {
  const { sb, user, canManageAdmins } = await requireAdmin();
  const [{ data: set }, { data: admins }, { data: logs }] = await Promise.all([
    sb.from("app_settings").select("*"),
    sb.from("admin_permissions").select("*,profiles!admin_permissions_user_id_fkey(full_name,email)").order("created_at"),
    sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(25),
  ]);
  const g = (k: string) => set?.find((s) => s.key === k)?.value ?? "";
  return (
    <div className="space-y-6"><h1 className="text-3xl">Configurações</h1>
      <section className="card p-5"><h2 className="mb-3 text-xl">Informações da igreja</h2>
        <ActionForm action={saveSettings} success="Configurações salvas" className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Nome da igreja</label><input name="church_name" defaultValue={g("church_name")} className="input" /></div>
          <div><label className="label">Cor de destaque</label><input type="color" name="accent_color" defaultValue={g("accent_color") || "#9A9A9A"} className="input !h-11 !p-1" /></div>
          <div className="sm:col-span-2"><label className="label">Mensagem de boas-vindas</label><textarea name="welcome_message" rows={2} defaultValue={g("welcome_message")} className="input" /></div>
          <div className="sm:col-span-2"><Submit>Salvar</Submit></div></ActionForm></section>
      <section className="card p-5"><h2 className="mb-3 text-xl">Administradores</h2>
        <ul className="divide-y divide-line">{(admins ?? []).map((a: any) => (
          <li key={a.user_id} className="py-3"><p className="font-semibold">{a.profiles?.full_name} <span className="text-sm font-normal text-ink/60">{a.profiles?.email}</span></p>
            {canManageAdmins ? <ActionForm action={updateAdminPerm} success="Permissões atualizadas" className="mt-2 flex flex-wrap items-center gap-4"><input type="hidden" name="user_id" value={a.user_id} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="can_finance" defaultChecked={a.can_finance} className="h-4 w-4 accent-[#262626]" />Acesso ao financeiro</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="can_manage_admins" defaultChecked={a.can_manage_admins} className="h-4 w-4 accent-[#262626]" />Gerenciar administradores</label>
              <Submit className="btn-ghost !py-2">Salvar</Submit>{a.user_id !== user.id && <ConfirmButton action={removeAdmin.bind(null, a.user_id)} label="Remover acesso" message={`Remover o acesso administrativo de ${a.profiles?.full_name}?`} success="Acesso removido" />}</ActionForm>
              : <p className="text-sm text-ink/60">{a.can_finance ? "Financeiro · " : ""}{a.can_manage_admins ? "Gerencia administradores" : "Administrador"}</p>}</li>))}</ul>
        {canManageAdmins && <ActionForm action={addAdmin} success="Administrador adicionado" resetOnSuccess className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <input type="email" name="email" required placeholder="E-mail de uma conta já cadastrada" className="input sm:col-span-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="can_finance" className="h-4 w-4 accent-[#262626]" />Acesso ao financeiro</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="can_manage_admins" className="h-4 w-4 accent-[#262626]" />Gerenciar administradores</label>
          <div className="sm:col-span-2"><Submit>Adicionar administrador</Submit></div></ActionForm>}</section>
      <section className="card p-5"><h2 className="mb-2 text-xl">Registro de alterações</h2>
        <ul className="divide-y divide-line text-sm">{(logs ?? []).map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><span>{l.action} em {l.table_name}</span><span className="text-ink/50">{fmtDate(l.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span></li>)}</ul></section>
    </div>);
}
