"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
export function SignOutButton() {
  const router = useRouter();
  return <button className="btn-ghost w-full" onClick={async () => { await supabaseBrowser().auth.signOut(); router.push("/login"); router.refresh(); }}>Sair</button>;
}
export function RefreshButton() {
  const router = useRouter();
  return <button className="btn w-full" onClick={() => router.refresh()}>Verificar novamente</button>;
}
