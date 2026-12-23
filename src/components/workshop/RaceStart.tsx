"use client";

import { Medal as MedalIcon, Play } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { medalOf } from "@/world/workshop/race/race";
import type { LevelKey } from "@/world/workshop/race/rivals";
import { type Choice, LEVEL_KEYS } from "@/world/workshop/race/settings";
import { clockText, METAL, panel } from "./RacePanel";

interface Props { choice: Choice; best: number | null; onLevel(level: LevelKey): void; onGhost(on: boolean): void; onStart(): void }

/** At the start line: whom to race against, and off you go. */
export function RaceStart({ choice, best, onLevel, onGhost, onStart }: Props) {
  const w = useLanguage().ui.world.workshop.race;
  return (
    <section
      aria-label={w.title}
      // After a click the keys belong to the bike again; those who tab around keep their place.
      onClick={(e) => e.detail > 0 && e.target instanceof HTMLElement && (document.activeElement as HTMLElement | null)?.blur()}
      className={`${panel} pointer-events-auto px-3.5 pb-3.5 pt-2.5`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-extrabold leading-tight">{w.title}</h2>
        {best !== null && <p className="text-sm font-semibold tabular-nums text-[#f0b45a]">{fmt(w.best, { time: clockText(best) })}</p>}
      </div>
      <fieldset className="mt-2 grid grid-cols-3 gap-1.5">
        <legend className="sr-only">{w.level}</legend>
        {LEVEL_KEYS.map((key, i) => {
          const place = choice.places[key], medal = place ? medalOf(place) : null;
          return (
            <label key={key} className="relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/8 px-1.5 text-sm font-bold hover:bg-white/14 has-checked:bg-[#f6ead6] has-checked:text-[#231a16] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#f3b45c]">
              <input type="radio" name="race-level" checked={choice.level === key} onChange={() => onLevel(key)} className="absolute inset-0 cursor-pointer opacity-0" />
              <kbd aria-hidden="true" className="font-mono text-xs font-medium opacity-60 [@media(pointer:coarse)]:hidden">{i + 1}</kbd>
              {w.levels[key]}
              {medal && <MedalIcon role="img" aria-label={w.medals[medal]} className="size-4 shrink-0 rounded-full bg-[#1d191d] p-px" style={{ color: METAL[medal] }} />}
            </label>
          );
        })}
      </fieldset>
      {best !== null && (
        <label className="mt-1.5 flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium [@media(pointer:coarse)]:min-h-11">
          <input type="checkbox" checked={choice.ghost} onChange={(e) => onGhost(e.target.checked)} className="size-4 accent-[#f3b45c]" />
          {w.ghost}
        </label>
      )}
      <button type="button" onClick={onStart} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
        <Play aria-hidden="true" className="size-4 fill-current" />{w.start}
        <kbd aria-hidden="true" className="rounded border border-black/30 px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden">{w.enter}</kbd>
      </button>
    </section>
  );
}
