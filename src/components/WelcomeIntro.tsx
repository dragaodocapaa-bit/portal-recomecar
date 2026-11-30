"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import Image from "next/image";

// Abertura "digitando" mostrada uma vez a cada login (o login grava a marca em sessionStorage).
const KEY = "rc-welcome";
const useIso = typeof window !== "undefined" ? useLayoutEffect : useEffect; // lê o sessionStorage antes de pintar, sem erro de hidratação
export function WelcomeIntro({ name }: { name: string }) {
  const [show, setShow] = useState(false);
  useIso(() => { try { if (sessionStorage.getItem(KEY) === "1") { sessionStorage.removeItem(KEY); setShow(true); } } catch {} }, []);
  const [out, setOut] = useState(false);
  const l1 = "Seja bem-vindo à Recomeçar Church,"; const l2 = `${name}.`; const full = l1 + l2;
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!show) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setN(full.length); const t = setTimeout(close, 1200); return () => clearTimeout(t); }
    if (n < full.length) { const t = setTimeout(() => setN(n + 1), n === l1.length ? 350 : 55); return () => clearTimeout(t); }
    const t = setTimeout(close, 1100); return () => clearTimeout(t);
  }, [show, n]); // eslint-disable-line
  function close() { setOut(true); setTimeout(() => setShow(false), 500); }

  if (!show) return null;
  const a = full.slice(0, Math.min(n, l1.length)); const b = n > l1.length ? full.slice(l1.length, n) : "";
  return (
    <div role="dialog" aria-label="Boas-vindas" onClick={close}
      className={`fixed inset-0 z-[200] flex cursor-pointer flex-col items-center justify-center gap-8 bg-pine-dark px-6 text-center text-white transition-opacity duration-500 ${out ? "opacity-0" : "opacity-100"}`}>
      <Image src="/logo.png" alt="Recomeçar Church" width={925} height={341} priority className="h-auto w-48 sm:w-64" />
      <p className="font-display min-h-[5.5rem] max-w-xl text-2xl leading-snug sm:text-4xl" aria-live="polite">
        {a}{b && <><br /><span>{b}</span></>}<span className="ml-0.5 inline-block animate-[blink_1s_steps(1)_infinite] font-light">|</span>
      </p>
      <span className="text-xs text-white/40">Toque para pular</span>
    </div>
  );
}
