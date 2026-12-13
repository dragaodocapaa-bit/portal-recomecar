import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ActionForm, Submit, Avatar, ChildBadge } from "@/components/ui";
import { adminUpdateMember } from "@/app/actions";
import { brl, isChildProfile } from "@/lib/utils";
import { currentMonthKey, longLabel, monthsEndingAt, shortLabel } from "@/lib/tithes";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb, canFinance } = await requireAdmin();
  const { data: m } = await sb.from("profiles").select("*").eq("id", params.id).maybeSingle();
  if (!m) notFound();
  const cur = currentMonthKey(); const keys = monthsEndingAt(cur, 12);
  const tithes = canFinance ? ((await sb.from("tithes").select("ref_month,amount").eq("member_id", m.id).gte("ref_month", `${keys[0]}-01`).lte("ref_month", `${cur}-01`)).data ?? []) : null;
  const tMap = new Map<string, number>((tithes ?? []).map((t: any) => [String(t.ref_month).slice(0, 7), Number(t.amount)] as [string, number]));
  const tTotal = Array.from(tMap.values()).reduce((a, v) => a + v, 0);
  return (
    <div className="space-y-5"><Link href="/admin/membros" className="text-sm font-semibold text-pine">Voltar aos membros</Link>
      <div className="flex items-center gap-4"><Avatar src={m.avatar_url} name={m.full_name} size={64} /><div><h1 className="text-3xl">{isChildProfile(m) && <ChildBadge />}{m.full_name}</h1><p className="text-sm text-ink/60">{m.guardian_email ? `Criança · e-mail do responsável: ${m.guardian_email} · login: ${m.email}` : m.email}</p></div></div>
      <section className="card p-5"><ActionForm action={adminUpdateMember} success="Cadastro atualizado" className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={m.id} />
        <div className="sm:col-span-2"><label className="label">Nome completo</label><input name="full_name" required minLength={3} defaultValue={m.full_name} className="input" /></div>
        <div><label className="label">Telefone</label><input name="phone" defaultValue={m.phone ?? ""} className="input" /></div><div><label className="label">Nascimento</label><input type="date" name="birth_date" defaultValue={m.birth_date ?? ""} className="input" /></div>
        <div><label className="label">Sexo</label><select name="gender" defaultValue={m.gender ?? ""} className="input"><option value="">Não informado</option><option value="M">Masculino</option><option value="F">Feminino</option></select></div>
        <div className="sm:col-span-2"><label className="label">Endereço</label><input name="address" defaultValue={m.address ?? ""} className="input" /></div>
        <div><label className="label">CEP</label><input name="cep" defaultValue={m.cep ?? ""} className="input" /></div><div className="grid grid-cols-[1fr_5rem] gap-3"><div><label className="label">Cidade</label><input name="city" defaultValue={m.city ?? ""} className="input" /></div><div><label className="label">UF</label><input name="state" maxLength={2} defaultValue={m.state ?? ""} className="input" /></div></div>
        <div className="sm:col-span-2"><Submit>Salvar</Submit></div></ActionForm></section>
      {tithes && (
        <section className="card p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl">Dízimos (últimos 12 meses)</h2><p className="text-sm text-ink/60">{tMap.size} de 12 meses · total {brl(tTotal)}</p></div>
          <Link href={`/admin/dizimos?mes=${cur}&q=${encodeURIComponent(m.full_name)}`} className="btn-ghost">Registrar / editar</Link></div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">{keys.map((k) => <Link key={k} href={`/admin/dizimos?mes=${k}&q=${encodeURIComponent(m.full_name)}`} title={longLabel(k)} className={`rounded-xl border p-3 text-center text-sm ${tMap.has(k) ? "border-pine/30 bg-pine-soft" : "border-line bg-white text-ink/50"}`}><span className="block text-xs">{shortLabel(k)}</span><b className="block text-[13px] sm:text-sm">{tMap.has(k) ? brl(tMap.get(k)!) : "-"}</b></Link>)}</div></section>)}
    </div>);
}
