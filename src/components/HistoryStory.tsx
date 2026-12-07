"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowLeft, ChevronDown, FastForward, Plus } from "lucide-react";

/* ------------------------------------------------------------------ texto da história (exatamente como enviado) */
const T = {
  p1: "A Recomeçar Church nasceu de uma conversa simples, mas que carregava um grande propósito de Deus.",
  p2: "O nome surgiu de maneira espontânea, em uma conversa da missionária Jéssica, em um momento em que todos entendiam que estavam vivendo o início de um novo tempo. E foi assim que o nome ganhou significado: Recomeçar. Uma nova história, um novo capítulo e uma oportunidade de viver os planos de Deus.",
  p3: "No dia 09 de dezembro de 2024, demos os nossos primeiros passos. Com fé, coragem e disposição, encontramos um espaço no bairro Frimisa, alugamos o local e começamos a construir aquilo que Deus havia colocado em nossos corações.",
  p4: "Não começamos com grandes estruturas ou multidões. Começamos com uma família, alguns membros e um propósito em comum: servir a Deus, anunciar o Evangelho, acolher pessoas e construir uma família de fé.",
  p5: "Cada culto, cada oração, cada desafio e cada conquista fizeram parte dessa caminhada. Aos poucos, fomos entendendo que a igreja não é feita apenas de paredes, cadeiras ou um endereço, mas de pessoas, amor, comunhão e da presença de Deus.",
  p6: "Desde aquele primeiro dia, seguimos caminhando. Enfrentamos desafios, aprendemos, crescemos e continuamos acreditando que Deus ainda tem muito para realizar através desta casa.",
  p7: "Hoje, olhando para trás, vemos que tudo começou de maneira simples, mas com um propósito enorme.",
  p8: "A Recomeçar Church continua de pé, porque nossa história não é sobre como começamos, mas sobre Aquele que nos sustentou até aqui.",
  p9: "E seguimos com a mesma fé do primeiro dia, acreditando que o melhor de Deus ainda está por vir.",
  p10: "E é por isso que carregamos em nosso nome e em nossa essência uma mensagem que representa tudo aquilo em que acreditamos:",
  quote: "Todo dia é uma oportunidade de recomeçar.",
  p11: "Porque sempre existe um novo começo, uma nova chance, uma nova história e um Deus que continua fazendo novas todas as coisas.",
  sign: "RECOMEÇAR CHURCH — Todo dia é uma oportunidade de recomeçar!",
};
const FOUNDING = Date.UTC(2024, 11, 9, 12); // 09/12/2024
const SERIF = "[font-family:var(--font-serif),Georgia,serif]";
const IDS = ["inicio", "c1", "c2", "c3", "c4", "c5", "c6", "c7"];
const LABELS = ["Início", "Uma conversa simples", "O nome", "9 de dezembro de 2024", "Começamos pequenos", "A igreja é gente", "Seguimos caminhando", "Nossa essência"];

/* ------------------------------------------------------------------ utilidades de animação */
const Instant = createContext(false); // true = sem animação (preferência do sistema ou botão "Pular")

function Caret() { return <span aria-hidden className="relative inline-block w-0"><span className="absolute -left-px top-[0.12em] h-[1em] w-[2px] animate-[blink_1s_steps(1)_infinite] bg-white/80" /></span>; }

// Texto sendo "digitado". Não muda o tamanho do bloco: o restante fica invisível ocupando o lugar.
function Typed({ text, play, onDone, speed = 24, className }: { text: string; play: boolean; onDone?: () => void; speed?: number; className?: string }) {
  const instant = useContext(Instant); const [n, setN] = useState(0); const done = useRef(false);
  useEffect(() => {
    if (!play) return;
    const finish = () => { if (!done.current) { done.current = true; onDone?.(); } };
    if (instant) { setN(text.length); finish(); return; }
    let i = n; let t: ReturnType<typeof setTimeout>;
    const tick = () => { i++; setN(i); if (i >= text.length) { finish(); return; } const ch = text[i - 1]; t = setTimeout(tick, /[.!?]/.test(ch) ? speed * 11 : /[,:;—]/.test(ch) ? speed * 5 : speed); };
    t = setTimeout(tick, 280); return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, instant]);
  return (<span className={className}><span className="sr-only">{text}</span>
    <span aria-hidden>{text.slice(0, n)}{play && n < text.length && <Caret />}<span className="select-none opacity-0">{text.slice(n)}</span></span></span>);
}

type Seq = { inView: boolean; play: (i: number) => boolean; next: (i: number) => () => void };
function Beats({ children }: { children: (q: Seq) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); const inView = useInView(ref, { once: true, amount: 0.3 }); const [step, setStep] = useState(0);
  const q: Seq = { inView, play: (i) => inView && step >= i, next: (i) => () => setStep((s) => Math.max(s, i + 1)) };
  return <div ref={ref}>{children(q)}</div>;
}
// dispara uma ação alguns ms depois de "play" ficar verdadeiro (para animações que não são texto)
function useAfter(play: boolean, ms: number, cb: () => void) {
  const instant = useContext(Instant);
  useEffect(() => { if (!play) return; const t = setTimeout(cb, instant ? 0 : ms); return () => clearTimeout(t); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, instant]);
}
function useCount(to: number, play: boolean, ms = 1800, from = 0) {
  const instant = useContext(Instant); const [v, setV] = useState(from);
  useEffect(() => {
    if (!play) return; if (instant) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const p = Math.min(1, (t - t0) / ms); setV(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [play, instant, to, from, ms]);
  return v;
}
function Fade({ play, delay = 0, className, children }: { play: boolean; delay?: number; className?: string; children: ReactNode }) {
  const instant = useContext(Instant);
  return <motion.div className={className} initial={{ opacity: 0, y: 22 }} animate={play ? { opacity: 1, y: 0 } : {}} transition={{ duration: instant ? 0 : 1.1, delay: instant ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>;
}

/* ------------------------------------------------------------------ elementos visuais */
// Broto que cresce (símbolo do "recomeçar")
function Sprout({ play, className }: { play: boolean; className?: string }) {
  const instant = useContext(Instant); const d = (s: number, delay = 0) => ({ duration: instant ? 0 : s, delay: instant ? 0 : delay, ease: "easeInOut" as const });
  return (
    <svg viewBox="0 0 120 160" fill="none" className={className} aria-hidden>
      <motion.path d="M60 152 C60 122 58 96 62 62" stroke="white" strokeWidth="1.6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={play ? { pathLength: 1 } : {}} transition={d(1.6)} />
      <motion.path d="M62 62 C90 58 108 38 104 12 C78 14 60 34 62 62 Z" stroke="white" strokeWidth="1.6" strokeLinejoin="round" fill="white" initial={{ pathLength: 0, fillOpacity: 0 }} animate={play ? { pathLength: 1, fillOpacity: 0.1 } : {}} transition={d(1.8, 1.1)} />
      <motion.path d="M60 108 C42 106 28 94 28 76 C46 78 58 90 60 108 Z" stroke="white" strokeWidth="1.6" strokeLinejoin="round" fill="white" initial={{ pathLength: 0, fillOpacity: 0 }} animate={play ? { pathLength: 1, fillOpacity: 0.08 } : {}} transition={d(1.5, 0.9)} />
      <motion.path d="M62 62 C76 48 90 34 100 18" stroke="white" strokeOpacity="0.5" strokeWidth="1" strokeLinecap="round" initial={{ pathLength: 0 }} animate={play ? { pathLength: 1 } : {}} transition={d(1.2, 2)} />
    </svg>);
}
const DOTS = Array.from({ length: 26 }, (_, i) => ({ l: (i * 37 + 11) % 100, s: 2 + ((i * 7) % 4), d: 18 + ((i * 5) % 16), o: (i * 3) % 18 }));
function Atmosphere() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-[-18%] h-[70vh] w-[110vw] -translate-x-1/2 rounded-full opacity-[0.16] blur-3xl" style={{ background: "radial-gradient(closest-side, rgba(255,214,150,.9), rgba(255,214,150,0))" }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(120% 80% at 50% 120%, rgba(255,255,255,.06), transparent 60%)" }} />
      {DOTS.map((p, i) => <span key={i} className="absolute bottom-[-12px] rounded-full bg-white/70 animate-[hist-float_linear_infinite]" style={{ left: `${p.l}%`, width: p.s, height: p.s, animationDuration: `${p.d}s`, animationDelay: `-${p.o}s`, filter: "blur(.4px)" }} />)}
    </div>);
}
function Photos({ urls }: { urls: string[] }) {
  const ref = useRef<HTMLDivElement>(null); const inView = useInView(ref, { once: true, amount: 0.2 }); const instant = useContext(Instant);
  return (
    <div ref={ref} className={`grid grid-cols-2 gap-3 md:gap-4 ${urls.length === 1 ? "mx-auto max-w-sm md:max-w-md" : ""}`}>
      {urls.map((u, i) => (
        <motion.figure key={u} className={`relative overflow-hidden rounded-2xl border border-white/10 shadow-[0_30px_80px_-30px_rgba(255,214,150,.35)] ${urls.length === 1 ? "col-span-2 aspect-[3/4]" : urls.length === 2 ? "aspect-[3/4]" : i === 0 ? "col-span-2 aspect-[4/3]" : "aspect-square"}`}
          style={i > 0 ? { rotate: i % 2 ? "-1.4deg" : "1.4deg" } : undefined}
          initial={{ opacity: 0, scale: 1.08, filter: "blur(16px)", y: 30 }} animate={inView ? { opacity: 1, scale: 1, filter: "blur(0px)", y: 0 } : {}} transition={{ duration: instant ? 0 : 1.5, delay: instant ? 0 : i * 0.45, ease: [0.22, 1, 0.36, 1] }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt="" loading="lazy" style={{ objectPosition: "50% 30%" }} className="h-full w-full animate-[hist-kb_24s_ease-in-out_infinite_alternate] object-cover" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </motion.figure>))}
    </div>);
}
function Kicker({ children, play }: { children: ReactNode; play: boolean }) {
  return <Fade play={play} className="mb-5 flex items-center gap-3 font-sans text-[11px] uppercase tracking-[0.4em] text-white/50"><span className="h-px w-10 bg-white/40" />{children}</Fade>;
}
function Chapter({ id, n, urls, flip, isAdmin, children }: { id: string; n: number; urls: string[]; flip?: boolean; isAdmin: boolean; children: ReactNode }) {
  const has = urls.length > 0;
  return (
    <section id={id} className="relative flex min-h-[100svh] items-center overflow-hidden px-6 py-28 md:px-14">
      <span aria-hidden className={`pointer-events-none absolute top-6 select-none text-[34vw] font-light leading-none text-white/[0.035] md:text-[22rem] ${SERIF} ${flip ? "left-2" : "right-2"}`}>{String(n).padStart(2, "0")}</span>
      <div className={`relative z-10 mx-auto grid w-full items-center gap-12 ${has ? "max-w-6xl md:grid-cols-2" : "max-w-3xl"}`}>
        <div className={flip && has ? "md:order-2" : ""}>{children}</div>
        {has && <div className={flip ? "md:order-1" : ""}><Photos urls={urls} /></div>}
      </div>
      {isAdmin && !has && <Link href={`/admin/historia#cap-${n}`} className="absolute bottom-6 right-6 z-10 inline-flex items-center gap-1.5 rounded-full border border-dashed border-white/25 px-3 py-1.5 font-sans text-xs text-white/50 transition hover:border-white/60 hover:text-white"><Plus size={13} />Adicionar fotos deste capítulo</Link>}
    </section>);
}
const Title = ({ text, q, i }: { text: string; q: Seq; i: number }) => <h2 className={`mb-6 text-4xl font-light leading-[1.05] tracking-tight text-white md:text-6xl ${SERIF}`}><Typed text={text} play={q.play(i)} onDone={q.next(i)} speed={52} /></h2>;
const P = ({ text, q, i, className = "" }: { text: string; q: Seq; i: number; className?: string }) => <p className={`text-xl leading-relaxed text-white/85 md:text-[1.7rem] md:leading-[1.55] ${SERIF} ${className}`}><Typed text={text} play={q.play(i)} onDone={q.next(i)} /></p>;

/* ------------------------------------------------------------------ abertura */
function Hero() {
  const instant = useContext(Instant); const [go, setGo] = useState(false); const [type, setType] = useState(false);
  useEffect(() => { const t = setTimeout(() => setGo(true), instant ? 0 : 350); return () => clearTimeout(t); }, [instant]);
  useEffect(() => { if (!go) return; const t = setTimeout(() => setType(true), instant ? 0 : 3200); return () => clearTimeout(t); }, [go, instant]);
  const dl = (s: number) => (instant ? 0 : s);
  return (
    <section id="inicio" className="relative flex min-h-[100svh] flex-col items-center justify-center px-6 text-center">
      <Sprout play={go} className="h-36 w-auto md:h-52" />
      <motion.div initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={go ? { opacity: 1, y: 0, scale: 1 } : {}} transition={{ duration: dl(1.4), delay: dl(2) }} className="mt-4">
        <Image src="/logo.png" alt="Recomeçar Church" width={925} height={341} priority className="h-auto w-64 md:w-[22rem]" />
      </motion.div>
      <h1 className="mt-10 font-sans text-xs uppercase tracking-[0.55em] text-white/70 md:text-sm"><Typed text="Nossa História" play={type} speed={85} /></h1>
      <motion.p initial={{ opacity: 0 }} animate={type ? { opacity: 1 } : {}} transition={{ duration: dl(1.6), delay: dl(1.6) }} className={`mt-5 max-w-md text-xl italic text-white/60 md:text-2xl ${SERIF}`}>Todo dia é uma oportunidade de recomeçar.</motion.p>
      <motion.div initial={{ opacity: 0 }} animate={type ? { opacity: 1 } : {}} transition={{ delay: dl(3.4), duration: dl(1) }} className="absolute bottom-8 flex flex-col items-center gap-2 font-sans text-[11px] uppercase tracking-[0.3em] text-white/40">
        role para viver a história<ChevronDown size={18} className="animate-bounce" /></motion.div>
    </section>);
}

/* ------------------------------------------------------------------ capítulos */
type PH = Record<string, string[]>;
function Ch1({ ph, a }: { ph: PH; a: boolean }) {
  return (<Chapter id="c1" n={1} urls={ph["1"] ?? []} isAdmin={a}><Beats>{(q) => (<><Kicker play={q.inView}>Capítulo 1</Kicker><Title text="Uma conversa simples" q={q} i={0} /><P text={T.p1} q={q} i={1} /></>)}</Beats></Chapter>);
}
function Ch2({ ph, a }: { ph: PH; a: boolean }) {
  const word = "Recomeçar".split(""); const instant = useContext(Instant);
  return (<Chapter id="c2" n={2} urls={ph["2"] ?? []} flip isAdmin={a}><Beats>{(q) => (<Word q={q} word={word} instant={instant} />)}</Beats></Chapter>);
}
function Word({ q, word, instant }: { q: Seq; word: string[]; instant: boolean }) {
  useAfter(q.inView, word.length * 90 + 900, q.next(0));
  return (<>
    <Kicker play={q.inView}>Capítulo 2</Kicker>
    <div className="relative mb-8 flex items-end gap-4">
      <h2 aria-label="Recomeçar" className={`text-[15vw] font-light leading-none tracking-tight text-white md:text-8xl ${SERIF}`}>
        {word.map((ch, i) => <motion.span aria-hidden key={i} className="inline-block" initial={{ opacity: 0, y: 40, filter: "blur(10px)" }} animate={q.inView ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}} transition={{ duration: instant ? 0 : 0.8, delay: instant ? 0 : i * 0.09, ease: [0.22, 1, 0.36, 1] }}>{ch}</motion.span>)}
      </h2>
      <Sprout play={q.inView} className="mb-2 hidden h-16 w-auto opacity-80 md:block" />
    </div>
    <P text={T.p2} q={q} i={1} />
  </>);
}
const pad = (n: number) => String(n).padStart(2, "0");
const Cell = ({ v, l }: { v: string; l: string }) => <div className="text-center"><div className={`text-6xl font-light tabular-nums leading-none text-white md:text-8xl ${SERIF}`}>{v}</div><div className="mt-2 font-sans text-[10px] uppercase tracking-[0.35em] text-white/40">{l}</div></div>;
function DateBlock({ q }: { q: Seq }) {
  const d = useCount(9, q.play(0), 1400), m = useCount(12, q.play(0), 1700), y = useCount(2024, q.play(0), 2300, 2000);
  useAfter(q.inView, 2600, q.next(0));
  return (<>
    <Kicker play={q.inView}>Capítulo 3</Kicker>
    <Fade play={q.inView} className="mb-3 flex items-end gap-5 md:gap-8"><Cell v={pad(d)} l="dia" /><span className="mb-6 h-px w-8 bg-white/30" /><Cell v={pad(m)} l="mês" /><span className="mb-6 h-px w-8 bg-white/30" /><Cell v={String(y)} l="ano" /></Fade>
    <Fade play={q.play(1)} className="mb-7 font-sans text-xs uppercase tracking-[0.35em] text-white/55">Os primeiros passos · bairro Frimisa</Fade>
    <P text={T.p3} q={q} i={1} />
  </>);
}
function Ch3({ ph, a }: { ph: PH; a: boolean }) { return (<Chapter id="c3" n={3} urls={ph["3"] ?? []} isAdmin={a}><Beats>{(q) => <DateBlock q={q} />}</Beats></Chapter>); }
const PILLARS = ["Servir a Deus", "Anunciar o Evangelho", "Acolher pessoas", "Construir uma família de fé"];
function Ch4({ ph, a }: { ph: PH; a: boolean }) {
  const instant = useContext(Instant);
  return (<Chapter id="c4" n={4} urls={ph["4"] ?? []} flip isAdmin={a}><Beats>{(q) => (<>
    <Kicker play={q.inView}>Capítulo 4</Kicker><Title text="Começamos pequenos" q={q} i={0} /><P text={T.p4} q={q} i={1} />
    <ul className="mt-8 grid gap-3 sm:grid-cols-2">{PILLARS.map((t, i) => (
      <motion.li key={t} initial={{ opacity: 0, y: 18 }} animate={q.play(2) ? { opacity: 1, y: 0 } : {}} transition={{ duration: instant ? 0 : 0.9, delay: instant ? 0 : i * 0.3 }}
        className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 font-sans text-sm text-white/90 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-[rgb(255,214,150)] shadow-[0_0_12px_rgba(255,214,150,.9)]" />{t}</motion.li>))}</ul>
    </>)}</Beats></Chapter>);
}
const WORDS = ["Pessoas", "Amor", "Comunhão", "A presença de Deus"];
function Ch5({ ph, a }: { ph: PH; a: boolean }) {
  const instant = useContext(Instant);
  return (<Chapter id="c5" n={5} urls={ph["5"] ?? []} isAdmin={a}><Beats>{(q) => (<>
    <Kicker play={q.inView}>Capítulo 5</Kicker><Title text="A igreja é gente" q={q} i={0} /><P text={T.p5} q={q} i={1} />
    <div className="mt-8 flex flex-wrap gap-3">{WORDS.map((w, i) => (
      <motion.span key={w} initial={{ opacity: 0, scale: 0.85, y: 12 }} animate={q.play(2) ? { opacity: 1, scale: 1, y: 0 } : {}} transition={{ duration: instant ? 0 : 0.9, delay: instant ? 0 : i * 0.35 }}
        className={`rounded-full border border-white/20 px-5 py-2 text-xl italic text-white/90 ${SERIF}`}>{w}</motion.span>))}</div></>)}</Beats></Chapter>);
}
function WalkPath({ play }: { play: boolean }) {
  const instant = useContext(Instant);
  return (
    <svg viewBox="0 0 700 120" className="mt-10 h-24 w-full max-w-xl" fill="none" aria-hidden>
      <motion.path d="M4 90 C 120 10, 220 120, 340 62 S 560 4, 696 70" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="2 7" strokeLinecap="round" initial={{ pathLength: 0 }} animate={play ? { pathLength: 1 } : {}} transition={{ duration: instant ? 0 : 3.2, ease: "easeInOut" }} />
      {[[4, 90], [340, 62], [696, 70]].map(([x, y], i) => <motion.circle key={i} cx={x} cy={y} r="5" fill="rgb(255,214,150)" initial={{ opacity: 0, scale: 0 }} animate={play ? { opacity: 1, scale: 1 } : {}} transition={{ delay: instant ? 0 : i * 1.5, duration: instant ? 0 : 0.6 }} />)}
    </svg>);
}
function Ch6({ ph, a }: { ph: PH; a: boolean }) {
  return (<Chapter id="c6" n={6} urls={ph["6"] ?? []} flip isAdmin={a}><Beats>{(q) => (<>
    <Kicker play={q.inView}>Capítulo 6</Kicker><Title text="Seguimos caminhando" q={q} i={0} />
    <div className="space-y-5"><P text={T.p6} q={q} i={1} /><P text={T.p7} q={q} i={2} /><P text={T.p8} q={q} i={3} className="!text-white italic" /><P text={T.p9} q={q} i={4} /></div>
    <WalkPath play={q.play(1)} /></>)}</Beats></Chapter>);
}
function Days({ play }: { play: boolean }) {
  const days = Math.max(0, Math.floor((Date.now() - FOUNDING) / 864e5)); const v = useCount(days, play, 2800);
  return (<Fade play={play} className="my-10 text-center"><div className={`text-6xl font-light tabular-nums text-white md:text-8xl ${SERIF}`}>{v.toLocaleString("pt-BR")}</div>
    <div className="mt-2 font-sans text-xs uppercase tracking-[0.35em] text-white/50">dias de história, e contando</div></Fade>);
}
function Ch7({ ph, a }: { ph: PH; a: boolean }) {
  return (<Chapter id="c7" n={7} urls={ph["7"] ?? []} isAdmin={a}><Beats>{(q) => (<>
    <Kicker play={q.inView}>Capítulo 7</Kicker><Title text="Nossa essência" q={q} i={0} />
    <P text={T.p10} q={q} i={1} />
    <blockquote className={`my-8 border-l border-[rgb(255,214,150)]/60 pl-6 text-3xl italic leading-snug text-white md:text-5xl ${SERIF} [text-shadow:0_0_40px_rgba(255,214,150,.35)]`}><Typed text={T.quote} play={q.play(2)} onDone={q.next(2)} speed={60} /></blockquote>
    <P text={T.p11} q={q} i={3} />
    <Days play={q.play(4)} />
    <Fade play={q.play(4)} delay={1.2} className="text-center">
      <Sprout play={q.play(4)} className="mx-auto mb-3 h-20 w-auto" />
      <p className="font-sans text-sm font-semibold uppercase tracking-[0.3em] text-white">{T.sign.split(" — ")[0]}</p>
      <p className={`mt-2 text-xl italic text-white/70 ${SERIF}`}>{T.sign.split(" — ")[1]}</p>
      <Link href="/dashboard" className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-sans text-sm font-semibold text-white transition hover:bg-white hover:text-black"><ArrowLeft size={16} />Voltar ao portal</Link>
    </Fade>
    </>)}</Beats></Chapter>);
}

/* ------------------------------------------------------------------ página */
export function HistoryStory({ photos, isAdmin }: { photos: PH; isAdmin: boolean }) {
  const root = useRef<HTMLDivElement>(null); const reduced = useReducedMotion(); const [skip, setSkip] = useState(false);
  const [progress, setProgress] = useState(0); const [active, setActive] = useState(0); const instant = skip || !!reduced;
  function onScroll() {
    const el = root.current; if (!el) return;
    setProgress(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight));
    let a = 0; IDS.forEach((id, i) => { const s = document.getElementById(id); if (s && s.offsetTop <= el.scrollTop + el.clientHeight * 0.5) a = i; }); setActive(a);
  }
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = prev; }; }, []);
  return (
    <Instant.Provider value={instant}>
      <div ref={root} onScroll={onScroll} className="fixed inset-0 z-[80] overflow-y-auto overflow-x-hidden scroll-smooth bg-[#050506] text-white" style={{ fontFamily: "var(--font-serif), Georgia, serif" }}>
        <Atmosphere />
        <div aria-hidden className="fixed inset-x-0 top-0 z-20 h-[2px] bg-white/10"><div className="h-full origin-left bg-white/80" style={{ transform: `scaleX(${progress})` }} /></div>
        <div className="fixed inset-x-0 top-0 z-20 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] font-sans text-xs">
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 font-semibold text-white/90 backdrop-blur transition hover:bg-white/20"><ArrowLeft size={14} />Voltar</Link>
          {!instant && <button type="button" onClick={() => setSkip(true)} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 font-semibold text-white/80 backdrop-blur transition hover:bg-white/20"><FastForward size={14} />Pular animações</button>}
        </div>
        <nav aria-label="Capítulos" className="fixed right-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 md:flex">
          {IDS.map((id, i) => <button key={id} type="button" aria-label={LABELS[i]} title={LABELS[i]} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: instant ? "auto" : "smooth" })} className={`h-2 w-2 rounded-full transition ${i === active ? "scale-150 bg-white" : "bg-white/30 hover:bg-white/60"}`} />)}
        </nav>
        <main className="relative z-10">
          <Hero /><Ch1 ph={photos} a={isAdmin} /><Ch2 ph={photos} a={isAdmin} /><Ch3 ph={photos} a={isAdmin} /><Ch4 ph={photos} a={isAdmin} /><Ch5 ph={photos} a={isAdmin} /><Ch6 ph={photos} a={isAdmin} /><Ch7 ph={photos} a={isAdmin} />
          <div className="h-16" />
        </main>
      </div>
    </Instant.Provider>);
}
