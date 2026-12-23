"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useWebGLSupport } from "@/hooks/useWebGLSupport";
import { RINGKAS } from "@/lib/site";

export type Phase = "intro" | "loading" | "failed";

const button = "inline-flex min-h-[52px] items-center rounded-full px-7 text-lg font-bold focus-visible:outline-[#fff1dc]";
const first = `${button} bg-[#f3b45c] text-[#231a16] hover:bg-[#ffc677] disabled:opacity-75`;
const second = `${button} border border-[#fff1dc]/45 text-[#fff1dc] hover:border-[#fff1dc] hover:bg-[#fff1dc]/10 disabled:opacity-75`;

/** The first screen, drawn on the server: who this is, and the two ways in. */
export function Opening({ phase, onStart }: { phase: Phase; onStart(): void }) {
  const { content, ui, toggleLanguage } = useLanguage(), w = ui.world.workshop;
  const webgl = useWebGLSupport(), reduce = usePrefersReducedMotion(), calm = reduce || !webgl;
  const ride = webgl && (
    <button key="ride" type="button" onClick={onStart} disabled={phase === "loading"} className={calm ? second : first}>
      {phase === "loading" ? w.loading : phase === "failed" ? w.retry : w.start}
    </button>
  );
  const compact = <Link key="compact" href={RINGKAS} className={calm ? first : second}>{w.compact}</Link>;
  return (
    <section aria-label={w.aria} className="fixed inset-0 isolate z-50 flex overflow-y-auto bg-[#2a1c22] text-[#fff1dc]">
      <Image src="/world/island.jpg" alt="" fill preload sizes="100vw" className="-z-10 object-cover object-[66%_50%]" />
      {/* Dark enough under the words: from the left on a wide screen, from below on a narrow one. */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-[linear-gradient(to_top,rgba(30,19,25,.95)_42%,rgba(30,19,25,.72)_62%,rgba(30,19,25,0)_84%)] md:bg-[linear-gradient(to_right,rgba(30,19,25,.94)_18%,rgba(30,19,25,.8)_46%,rgba(30,19,25,0)_76%)]" />
      <button type="button" onClick={toggleLanguage} aria-label={ui.world.hud.switchLang} className="absolute right-4 top-[calc(16px+env(safe-area-inset-top))] min-h-11 rounded-full bg-[#1d191d]/85 px-4 text-sm font-semibold hover:bg-[#1d191d]">
        {ui.world.hud.langLabel}
      </button>
      <div className="mt-auto flex w-full max-w-[680px] flex-col gap-6 px-5 pb-[calc(32px+env(safe-area-inset-bottom))] pt-24 md:my-auto md:pl-[clamp(32px,6vw,96px)] md:pt-16">
        <div>
          <h1 className="text-[clamp(48px,8vw,96px)] font-extrabold leading-[.92] tracking-[-0.035em] text-balance">{content.personal.name}</h1>
          <p className="mt-3 text-[clamp(18px,2.2vw,22px)] font-semibold text-[#f6cf94]">{w.role}</p>
        </div>
        <p className="max-w-[50ch] text-[17px] leading-relaxed">{w.summary}</p>
        {phase === "failed" && <p role="alert" className="font-semibold">{w.failed}</p>}
        {calm && <p className="max-w-[50ch] font-semibold">{webgl ? w.reducedMotion : w.noWebgl}</p>}
        <div className="flex flex-wrap gap-3">{calm ? [compact, ride] : [ride, compact]}</div>
        {webgl && (
          <>
            <ul className="flex flex-wrap gap-x-5 gap-y-2.5 text-sm [@media(pointer:coarse)]:hidden">
              {w.controls.map((c) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  {c.keys.map((k) => <kbd key={k} className="rounded-md border border-[#fff1dc]/30 bg-[#1d191d]/70 px-2 py-0.5 font-mono text-xs">{k}</kbd>)}
                  {c.label}
                </li>
              ))}
              <li>{w.look}</li>
            </ul>
            <p className="hidden text-sm [@media(pointer:coarse)]:block">{w.touch}</p>
          </>
        )}
      </div>
    </section>
  );
}
