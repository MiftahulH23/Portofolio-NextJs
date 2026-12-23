"use client";

import { Medal as MedalIcon, RotateCcw, Square, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { COURSE } from "@/world/workshop/race/course";
import { MEDALS, type Medal, type Race } from "@/world/workshop/race/race";

/** Seconds that "Go!" stays, and the difference to the record after an arch. */
const GO_SECONDS = 0.9, GAP_SECONDS = 3;

/** What the panel shows, in steps coarse enough not to redraw it every frame. */
export type RaceReading =
  | { phase: "countdown"; count: number }
  | { phase: "running"; clock: number; done: number; go: boolean; gap: number | null; fresh: boolean; energy: number; spent: boolean }
  | { phase: "over"; seconds: number; medal: Medal | null; record: boolean; gap: number | null };

const tenth = (n: number) => Math.round(n * 10) / 10;
export function readRace(race: Race | null): RaceReading | null {
  if (!race) return null;
  if (race.phase === "countdown") return { phase: "countdown", count: Math.ceil(race.left) };
  if (race.phase === "over") return { phase: "over", seconds: race.seconds, medal: race.medal, record: race.record, gap: race.gap === null ? null : tenth(race.gap) };
  const { seconds, next, splits, gap, energy, spent } = race;
  return {
    phase: "running", clock: Math.floor(seconds * 10) / 10, done: next, go: seconds < GO_SECONDS, spent, energy: Math.round(energy * 50) * 2,
    gap: gap === null ? null : tenth(gap), fresh: next > 0 && seconds - splits[next - 1] < GAP_SECONDS,
  };
}

/** Minutes and seconds with tenths. */
export function clockText(seconds: number) {
  const whole = tenth(seconds);
  return `${Math.floor(whole / 60)}:${(whole % 60).toFixed(1).padStart(4, "0")}`;
}
const gapText = (gap: number) => `${gap < 0 ? "−" : "+"}${Math.abs(gap).toFixed(1)}`;
const METAL: Record<Medal, string> = { gold: "#f5c451", silver: "#d3dae0", bronze: "#d28a55" };

/** What a screen reader hears; it changes at each arch, never with the clock. */
export function useRaceNews(r: RaceReading | null) {
  const w = useLanguage().ui.world.workshop.race;
  if (!r) return null;
  if (r.phase === "countdown") return w.ready;
  const gap = r.gap === null ? "" : `, ${fmt(r.gap <= 0 ? w.ahead : w.behind, { s: Math.abs(r.gap).toFixed(1) })}`;
  if (r.phase === "running") return r.done ? fmt(w.gate, { n: r.done, total: COURSE.length }) + gap : w.go;
  return `${fmt(w.done, { time: clockText(r.seconds) })}${gap}. ${r.medal ? w.medals[r.medal] : w.noMedal}.${r.record ? ` ${w.record}` : ""}`;
}

const panel = "w-[min(100%,360px)] rounded-xl bg-[#1d191d]/90 text-[#f6ead6] shadow-[0_4px_16px_rgba(0,0,0,.35)] [@media(pointer:coarse)]:w-[min(56vw,300px)]";
const action = "pointer-events-auto flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-bold hover:bg-white/10 [@media(pointer:coarse)]:min-h-11";

interface Handlers { onStop(): void; onRestart(): void }

export function RacePanel({ race, onStop, onRestart }: { race: Exclude<RaceReading, { phase: "over" }> } & Handlers) {
  const w = useLanguage().ui.world.workshop.race, on = race.phase === "running" ? race : null, done = on?.done ?? 0, energy = on?.energy ?? 100;
  return (
    <section aria-label={w.title} className={`${panel} px-3.5 pb-3 pt-2`}>
      <div className="flex items-baseline gap-2.5 tabular-nums">
        <span className="text-[30px] font-extrabold leading-none tracking-[-0.02em] [@media(pointer:coarse)]:text-2xl">{clockText(on?.clock ?? 0)}</span>
        {on?.fresh && on.gap !== null && <span className={`text-lg font-bold ${on.gap <= 0 ? "text-[#8fe0b0]" : "text-[#ff9f8a]"}`}>{gapText(on.gap)}</span>}
        <span className="ml-auto text-sm font-bold">{`${done}/${COURSE.length}`}</span>
      </div>
      <div
        role="meter" aria-label={w.energy} aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy}
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15"
      >
        <div className={`h-full origin-left rounded-full ${on?.spent ? "bg-[#ff7d62]" : "bg-[#f0b45a]"}`} style={{ transform: `scaleX(${energy / 100})` }} />
      </div>
      {done === 0 && (
        <p className="mt-2 text-sm font-medium leading-snug">
          <span className="[@media(pointer:coarse)]:hidden">{w.goal}</span>
          <span className="hidden [@media(pointer:coarse)]:inline">{w.goalTouch}</span>
        </p>
      )}
      <div className="-mx-2 -mb-1.5 mt-1 flex justify-between">
        <button type="button" onClick={onRestart} className={action}><RotateCcw aria-hidden="true" className="size-3.5" />{w.restart}<kbd aria-hidden="true" className="rounded border border-white/25 px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden">R</kbd></button>
        <button type="button" onClick={onStop} className={`${action} text-[#ffb09a]`}><Square aria-hidden="true" className="size-3 fill-current" />{w.stop}</button>
      </div>
    </section>
  );
}

/** Large and in the middle, over the road. */
export function StartCount({ race }: { race: RaceReading }) {
  const w = useLanguage().ui.world.workshop.race, text = race.phase === "countdown" ? race.count : race.phase === "running" && race.go ? w.go : null;
  return text === null ? null : (
    <p aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-[30%] z-20 text-center text-[clamp(72px,16vmin,150px)] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[#ffe9c2] [text-shadow:0_4px_28px_rgba(20,10,10,.75)]">{text}</p>
  );
}

export function RaceResult({ race, best, onStop, onRestart }: { race: Extract<RaceReading, { phase: "over" }>; best: number | null } & Handlers) {
  const w = useLanguage().ui.world.workshop.race, { medal, seconds, record, gap } = race;
  const next: Medal | null = medal === "gold" ? null : medal === "silver" ? "gold" : medal === "bronze" ? "silver" : "bronze";
  return (
    <section aria-label={w.title} className={`${panel} px-4 pb-3 pt-3.5`}>
      <div className="flex items-center gap-3.5">
        <MedalIcon aria-hidden="true" className="size-11 shrink-0" strokeWidth={1.75} style={{ color: medal ? METAL[medal] : "#8d8288" }} />
        <div>
          <p className="text-sm font-bold">{medal ? w.medals[medal] : w.noMedal}</p>
          <p className="flex items-baseline gap-2.5 text-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
            {clockText(seconds)}
            {gap !== null && <span className={`text-lg font-bold tracking-normal ${gap <= 0 ? "text-[#8fe0b0]" : "text-[#ff9f8a]"}`}>{gapText(gap)}</span>}
          </p>
        </div>
      </div>
      <p className="mt-2.5 text-sm font-semibold tabular-nums">{record ? w.record : best !== null && fmt(w.best, { time: clockText(best) })}</p>
      {next && <p className="text-sm tabular-nums text-[#f6ead6]/80">{fmt(w.next[next], { time: clockText(MEDALS[next]) })}</p>}
      <div className="-mx-1 mt-2.5 flex gap-2">
        <button type="button" onClick={onRestart} className="pointer-events-auto flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
          <RotateCcw aria-hidden="true" className="size-4" />{w.restart}
        </button>
        <button type="button" onClick={onStop} className={`${action} min-h-11 px-3.5`}><X aria-hidden="true" className="size-4" />{w.close}</button>
      </div>
    </section>
  );
}
