"use client";

import { Lamp, Sparkles } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { LANTERNS } from "@/world/workshop/lanterns";
import { SPARE } from "@/world/workshop/courier/courier";
import { panel } from "./RacePanel";

const useTexts = () => useLanguage().ui.world.workshop.lanterns;

/** What there is to say about a lantern that has just been lit; null most of the time. */
export function useLanternNews(lit: number | null) {
  const w = useTexts();
  return lit === null ? null : lit === LANTERNS.length ? w.all : fmt(w.fresh, { n: lit, total: LANTERNS.length });
}

export function LanternNotice({ text }: { text: string }) {
  return (
    <p className="flex max-w-[min(100%,360px)] items-center gap-2.5 rounded-xl bg-[#f3b45c] px-3.5 py-2 text-sm font-bold text-[#231a16] shadow-[0_4px_16px_rgba(0,0,0,.35)] [@media(pointer:coarse)]:max-w-[min(56vw,300px)]">
      <Lamp aria-hidden="true" className="size-5 shrink-0" />{text}
    </p>
  );
}

/** On the bridge, looking at the pavilion: how to light each lantern. */
export function LanternPanel({ lit, onFete }: { lit: readonly boolean[]; onFete(): void }) {
  const w = useTexts(), n = lit.filter(Boolean).length;
  return (
    <section aria-label={w.title} className={`${panel} px-3.5 pb-3.5 pt-2.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-extrabold leading-tight">{w.title}</h2>
        <p className="text-lg font-extrabold tabular-nums text-[#f0b45a]">{`${n}/${LANTERNS.length}`}</p>
      </div>
      {n < LANTERNS.length && <ul className="mt-2 flex flex-col gap-1 text-sm font-semibold leading-snug">
        {LANTERNS.map((key, i) => (
          <li key={key} className={`flex items-start gap-2 ${lit[i] ? "" : "text-[#f6ead6]/75"}`}>
            {lit[i] ? <Lamp role="img" aria-label={w.lit} className="mt-px size-4.5 shrink-0 fill-[#f3b45c]/40 text-[#f3b45c]" /> : <Lamp aria-hidden="true" className="mt-px size-4.5 shrink-0 opacity-50" />}
            {fmt(w.how[key], { s: SPARE })}
          </li>
        ))}
      </ul>}
      {n === LANTERNS.length && (
        <button type="button" onClick={onFete} className="pointer-events-auto mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
          <Sparkles aria-hidden="true" className="size-4" />{w.fete}
          <kbd aria-hidden="true" className="rounded border border-black/30 px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden">{w.space}</kbd>
        </button>
      )}
    </section>
  );
}
