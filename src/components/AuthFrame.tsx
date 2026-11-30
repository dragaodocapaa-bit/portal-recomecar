import type { ReactNode } from "react";
import Image from "next/image";
export function AuthFrame({ title, subtitle, children, wide }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-pine-dark p-12 text-white lg:flex">
        <Image src="/logo.png" alt="Recomeçar Church" width={925} height={341} priority className="h-auto w-64" />
        <div>
          <p className="font-display text-5xl leading-[1.05]">Todo dia é<br />uma oportunidade de<br />recomeçar.</p>
          <p className="mt-5 max-w-sm text-white/70">Acompanhe a programação, os avisos e as famílias da Recomeçar Church em um só lugar.</p>
        </div>
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-dawn/30 blur-3xl" />
        <p className="text-sm text-white/50">Recomeçar Church</p>
      </div>
      <div className="flex flex-col items-center justify-center gap-6 p-5 sm:p-10">
        <Image src="/logo-dark.png" alt="Recomeçar Church" width={925} height={341} priority className="h-auto w-56 lg:hidden" />
        <div className={`card w-full ${wide ? "max-w-2xl" : "max-w-md"} p-6 sm:p-8`}>
          <h1 className="font-display text-3xl">{title}</h1>{subtitle && <p className="mb-6 mt-1 text-ink/60">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
