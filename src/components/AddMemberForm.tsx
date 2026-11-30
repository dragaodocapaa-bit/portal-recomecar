"use client";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/ui";
import { addFamilyMember } from "@/app/actions";
const REL = ["Pai", "Mãe", "Filho", "Filha", "Cônjuge", "Outro"];
export function AddMemberForm({ familyId }: { familyId: string }) {
  const [child, setChild] = useState(false);
  return (
    <ActionForm action={addFamilyMember} success="Integrante adicionado" resetOnSuccess className="grid gap-3 sm:grid-cols-2">
      <div className="contents" onReset={() => setChild(false)}>
        <input type="hidden" name="family_id" value={familyId} />
        <input name="full_name" required placeholder="Nome completo" className="input" />
        <select name="relationship" required defaultValue="Filho" className="input">{REL.map((r) => <option key={r}>{r}</option>)}</select>
        <input type="date" name="birth_date" required className="input" aria-label="Data de nascimento" />
        <input name="phone" placeholder="Telefone (opcional)" className="input" />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="is_child" checked={child} onChange={(e) => setChild(e.target.checked)} className="h-4 w-4 accent-[#262626]" />É criança (não precisa de e-mail nem senha)</label>
        {!child && <>
          <input type="email" name="email" required placeholder="E-mail que o integrante vai usar no portal" className="input" autoComplete="off" />
          <input type="password" name="password" required minLength={8} placeholder="Senha do integrante (mín. 8 caracteres)" className="input" autoComplete="new-password" />
          <p className="text-xs text-ink/60 sm:col-span-2">O integrante já entra na sua família. O acesso é liberado depois que você confirmar o seu e-mail e a administração aprovar o cadastro. Ele pode trocar a senha em Perfil.</p>
        </>}
        <div className="sm:col-span-2"><Submit>Adicionar</Submit></div>
      </div>
    </ActionForm>
  );
}
