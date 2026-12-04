"use client";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/ui";
import { Field } from "@/components/AdminBits";
import { saveMinistryPost } from "@/app/actions";

// Formulário para o líder (ou administrador) publicar no mural do ministério: aviso, reunião ou enquete.
export function MinistryComposer({ ministryId }: { ministryId: string }) {
  const [kind, setKind] = useState("aviso");
  return (
    <section className="card p-5"><h2 className="mb-3 text-xl">Publicar para o grupo</h2>
      <ActionForm action={saveMinistryPost} success="Publicado para o grupo" resetOnSuccess className="grid gap-3 sm:grid-cols-2">
        <div className="contents" onReset={() => setKind("aviso")}>
          <input type="hidden" name="ministry_id" value={ministryId} />
          <Field label="O que você quer publicar?" full><select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="input">
            <option value="aviso">Aviso</option><option value="reuniao">Reunião (cada um marca: vou / talvez / não posso)</option><option value="enquete">Enquete (votação)</option></select></Field>
          <Field label={kind === "reuniao" ? "Nome da reunião" : kind === "enquete" ? "Pergunta" : "Título"} full><input name="title" required maxLength={160} className="input" /></Field>
          <Field label={kind === "aviso" ? "Mensagem" : "Detalhes (opcional)"} full><textarea name="body" rows={3} maxLength={2000} className="input" /></Field>
          {kind === "reuniao" && <>
            <Field label="Data e hora"><input type="datetime-local" name="event_at" required className="input" /></Field>
            <Field label="Local (opcional)"><input name="location" maxLength={160} className="input" /></Field></>}
          {kind === "enquete" && <>
            <Field label="Opções (uma por linha, de 2 a 10)" full><textarea name="options" rows={4} required className="input" placeholder={"Sábado à noite\nDomingo depois do culto"} /></Field>
            <Field label="Encerra em (opcional)"><input type="datetime-local" name="closes_at" className="input" /></Field>
            <label className="flex items-center gap-2 text-sm sm:self-end"><input type="checkbox" name="multiple" className="h-4 w-4" />Permitir marcar mais de uma opção</label></>}
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify_email" defaultChecked className="h-4 w-4" />Avisar os participantes deste ministério por e-mail</label>
          <div className="sm:col-span-2"><Submit>Publicar</Submit></div>
        </div>
      </ActionForm>
    </section>);
}
