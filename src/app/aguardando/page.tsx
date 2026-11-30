import { redirect } from "next/navigation";
import { requireSignedIn } from "@/lib/auth";
import { AuthFrame } from "@/components/AuthFrame";
import { SignOutButton, RefreshButton } from "@/components/SignOutButton";
export const dynamic = "force-dynamic";
export default async function Page() {
  const s = await requireSignedIn();
  if (s.approved) redirect("/dashboard");
  const first = s.profile.full_name.split(" ")[0];
  const t = !s.profile.active
    ? { title: "Conta desativada", text: "Seu acesso ao portal foi desativado. Fale com a secretaria da igreja para entender o que aconteceu." }
    : s.profile.status === "recusado"
      ? { title: "Cadastro não aprovado", text: "A administração não aprovou este cadastro. Se você acredita que houve um engano, fale com a secretaria da igreja." }
      : { title: "Aguardando aprovação", text: `Olá, ${first}! Seu cadastro foi recebido e está em análise pela administração da igreja. Assim que for aprovado, o portal será liberado para você. Isso protege os dados das famílias.` };
  const waiting = s.profile.active && s.profile.status !== "recusado";
  return (
    <AuthFrame title={t.title} subtitle={s.profile.email}>
      <p className="rounded-xl bg-pine-soft p-4 text-pine-dark">{t.text}</p>
      <div className="mt-5 space-y-3">{waiting && <RefreshButton />}<SignOutButton /></div>
    </AuthFrame>
  );
}
