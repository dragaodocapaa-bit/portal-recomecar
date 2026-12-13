"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Home, CalendarDays, Megaphone, Cake, User, Users, Newspaper, LayoutDashboard, Wallet, BarChart3, Settings, LogOut, Bell, ShieldCheck, Contact, ArrowLeft, UserCheck, HeartHandshake, BookOpen, Coins, FolderOpen } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar } from "./ui";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
const ICONS: Record<string, any> = { home: Home, cal: CalendarDays, ann: Megaphone, cake: Cake, user: User, users: Users, news: Newspaper, dash: LayoutDashboard, wallet: Wallet, chart: BarChart3, set: Settings, fam: Contact, shield: ShieldCheck, ok: UserCheck, min: HeartHandshake, his: BookOpen, tithe: Coins, folder: FolderOpen };

function NotificationsBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<{ id: string; title: string; body: string | null; link: string | null; created_at: string }[]>([]);
  const [read, setRead] = useState<Set<string>>(new Set());
  const sb = supabaseBrowser(); const router = useRouter(); const path = usePathname(); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]); // trocou de página: fecha o menu
  useEffect(() => { // toque fora ou tecla Esc fecha o menu (no celular ele ficava aberto por cima do conteúdo)
    if (!open) return;
    const out = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const load = async () => {
    const [n, r] = await Promise.all([
      sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(15),
      sb.from("notification_reads").select("notification_id").eq("user_id", userId),
    ]);
    setItems(n.data ?? []); setRead(new Set((r.data ?? []).map((x) => x.notification_id)));
  };
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []); // eslint-disable-line
  const unread = items.filter((i) => !read.has(i.id));
  const mark = async (ids: string[]) => {
    if (!ids.length) return;
    await sb.from("notification_reads").upsert(ids.map((id) => ({ user_id: userId, notification_id: id })));
    setRead((s) => new Set([...Array.from(s), ...ids]));
  };
  return (
    <div ref={box} className="sm:relative">
      <button aria-label="Notificações" aria-expanded={open} onClick={() => setOpen(!open)} className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white transition hover:bg-pine-soft">
        <Bell size={18} />{unread.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-dawn px-1 text-[11px] font-bold text-ink">{unread.length}</span>}
      </button>
      {open && (
        <div className="card absolute inset-x-3 top-full z-50 mt-2 overflow-hidden sm:inset-x-auto sm:right-0 sm:w-[22rem]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-base">Notificações</p>
            {unread.length > 0 && <button className="text-sm font-semibold text-pine" onClick={() => mark(unread.map((i) => i.id))}>Marcar todas como lidas</button>}
          </div>
          <div className="max-h-[min(24rem,65dvh)] overflow-y-auto overscroll-contain">
            {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink/60">Nada por aqui ainda. Novos avisos e eventos aparecem nesta lista.</p>}
            {items.map((i) => (
              <button key={i.id} onClick={() => { mark([i.id]); setOpen(false); if (i.link) { if (i.link === path) router.refresh(); else router.push(i.link); } }}
                className={`block w-full break-words border-b border-line/60 px-4 py-3 text-left text-sm last:border-0 hover:bg-mist ${read.has(i.id) ? "text-ink/60" : "font-medium"}`}>
                {i.title}{i.body && <span className="mt-0.5 block text-xs font-normal text-ink/60">{i.body}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Shell({ nav, user, churchName, children, area, isAdmin }: {
  nav: NavItem[]; user: { id: string; name: string; email: string; avatar: string | null }; churchName: string; children: ReactNode; area: "member" | "admin"; isAdmin?: boolean;
}) {
  const path = usePathname(); const router = useRouter(); const [menu, setMenu] = useState(false);
  useEffect(() => { document.querySelector('[data-bottom-nav] [data-active="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, [path]);
  const active = (h: string) => (h === "/admin" || h === "/dashboard" ? path === h : path.startsWith(h));
  const logout = async () => { await supabaseBrowser().auth.signOut(); router.push("/login"); router.refresh(); };
  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-pine-dark p-5 text-white md:flex">
        <Link href={area === "admin" ? "/admin" : "/dashboard"} className="mb-8 block" aria-label={churchName}>
          <Image src="/logo.png" alt={churchName} width={925} height={341} priority className="h-auto w-full" />
          {area === "admin" && <span className="mt-1 block text-center text-xs text-white/60">Administração</span>}
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((n) => { const I = ICONS[n.icon]; const a = active(n.href); return (
            <Link key={n.href} href={n.href} className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${a ? "bg-white/12 font-semibold" : "text-white/75 hover:bg-white/8"}`}>
              {a && <motion.span layoutId={`bar-${area}`} className="absolute left-0 top-2 h-6 w-1 rounded-full bg-dawn" />}<I size={18} />{n.label}{!!n.badge && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-dawn px-1 text-[11px] font-bold text-ink">{n.badge}</span>}
            </Link>); })}
        </nav>
        {area === "member" && isAdmin && <Link href="/admin" className="mb-2 flex items-center gap-3 rounded-xl bg-dawn px-3 py-2.5 text-sm font-semibold text-ink"><ShieldCheck size={18} />Painel administrativo</Link>}
        {area === "admin" && <Link href="/dashboard" className="mb-2 flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5 text-sm"><ArrowLeft size={18} />Ver como membro</Link>}
      </aside>
      <div className="min-w-0 flex-1 pb-24 md:pb-0">
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-mist/90 px-4 py-3 backdrop-blur md:px-8">
          <Link href={area === "admin" ? "/admin" : "/dashboard"} aria-label={churchName} className="md:hidden"><Image src="/logo-dark.png" alt={churchName} width={925} height={341} priority className="h-9 w-auto" /></Link><span className="hidden md:block" />
          <div className="flex items-center gap-3">
            <NotificationsBell userId={user.id} />
            <div className="relative">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 hover:bg-pine-soft">
                <Avatar src={user.avatar} name={user.name} size={32} /><span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">{user.name.split(" ")[0]}</span>
              </button>
              {menu && (
                <div className="card absolute right-0 z-50 mt-2 w-60 p-1.5" onClick={() => setMenu(false)}>
                  <p className="truncate px-3 pb-1 pt-2 text-sm font-semibold">{user.name}</p><p className="truncate px-3 pb-2 text-xs text-ink/60">{user.email}</p>
                  <Link href="/perfil" className="block rounded-lg px-3 py-2 text-sm hover:bg-mist">Meu perfil e senha</Link>
                  {isAdmin && <Link href="/admin/configuracoes" className="block rounded-lg px-3 py-2 text-sm hover:bg-mist">Configurações</Link>}
                  <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"><LogOut size={15} />Sair</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <motion.main key={path} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</motion.main>
      </div>
      <nav data-bottom-nav className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {nav.slice(0, area === "admin" ? 16 : 8).map((n) => { const I = ICONS[n.icon]; const a = active(n.href); return (
          <Link key={n.href} href={n.href} data-active={a ? "true" : undefined} className={`flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] ${a ? "font-semibold text-pine" : "text-ink/60"}`}>
            <span className="relative"><I size={21} />{!!n.badge && <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-dawn px-1 text-[10px] font-bold text-ink">{n.badge}</span>}</span>{n.label}</Link>); })}
        {isAdmin && area === "member" && <Link href="/admin" className="flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] text-ink/60"><ShieldCheck size={21} />Admin</Link>}
      </nav>
    </div>
  );
}
