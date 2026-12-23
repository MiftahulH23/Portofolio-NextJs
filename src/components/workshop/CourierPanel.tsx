"use client";

import { Circle, CircleCheck, PackageCheck, PackageX, Play, RotateCcw, Shuffle, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { PARCELS } from "@/world/workshop/courier/addresses";
import { SPARE } from "@/world/workshop/courier/courier";
import type { Deliveries } from "@/world/workshop/courier/log";
import { action, clockText, Controls, Meter, panel, tenth } from "./RacePanel";
import type { RideRef } from "./ride-ref";

/** Below this many seconds the clock turns red and shows tenths. */
const HURRY = 10;

export type CourierReading =
  | { phase: "plan" | "running"; left: number; done: number; energy: number; spent: boolean }
  | { phase: "over"; left: number; done: number; won: boolean; record: boolean };

export function readCourier({ courier: c }: RideRef): CourierReading | null {
  if (!c) return null;
  const done = c.done.filter(Boolean).length;
  if (c.phase === "over") return { phase: "over", left: tenth(c.left), done, won: c.won, record: c.record };
  // Whole seconds until it gets tight; both are cut, so the clock never shows time that is gone.
  return { phase: c.phase, left: c.left < HURRY ? Math.floor(c.left * 10) / 10 : Math.floor(c.left), done, energy: Math.round(c.energy * 50) * 2, spent: c.spent };
}

const useTexts = () => useLanguage().ui.world.workshop.courier;
const seconds = (n: number) => n.toFixed(1);

/** What a screen reader hears: every parcel, never the clock. */
export function useCourierNews(r: CourierReading | null) {
  const w = useTexts();
  if (!r) return null;
  if (r.phase === "plan") return w.plan;
  if (r.phase === "running") return r.done ? fmt(w.handed, { n: r.done, total: PARCELS }) : w.under;
  if (!("won" in r)) return null;
  return r.won ? `${w.won} ${fmt(w.left, { s: seconds(r.left) })}.${r.record ? ` ${w.record}` : ""}` : `${w.lost}. ${fmt(w.delivered, { n: r.done, total: PARCELS })}.`;
}

function Goals({ inTime, spare }: { inTime: boolean; spare: boolean }) {
  const w = useTexts();
  return (
    <ul className="mt-2 flex flex-col gap-1 text-sm font-semibold">
      {([[w.goalAll, inTime], [fmt(w.goalSpare, { s: SPARE }), spare]] as const).map(([text, reached]) => (
        <li key={text} className="flex items-center gap-2">
          {reached ? <CircleCheck role="img" aria-label={w.reached} className="size-4.5 shrink-0 text-[#8fe0b0]" /> : <Circle aria-hidden="true" className="size-4.5 shrink-0 opacity-45" />}
          {text}
        </li>
      ))}
    </ul>
  );
}

/** At the post tower: what it is about, and off you go. */
export function CourierStart({ log, onStart }: { log: Deliveries; onStart(): void }) {
  const w = useTexts();
  return (
    <section aria-label={w.title} className={`${panel} px-3.5 pb-3.5 pt-2.5`}>
      <h2 className="text-lg font-extrabold leading-tight">{w.title}</h2>
      <p className="mt-1 text-sm font-medium leading-snug">{w.about}</p>
      <Goals inTime={log.best !== null} spare={log.spare} />
      {log.best !== null && <p className="mt-2 text-sm font-semibold tabular-nums text-[#f0b45a]">{fmt(w.best, { s: seconds(log.best) })}</p>}
      <button type="button" onClick={onStart} className="pointer-events-auto mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
        <Play aria-hidden="true" className="size-4 fill-current" />{w.start}
        <kbd aria-hidden="true" className="rounded border border-black/30 px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden">{w.space}</kbd>
      </button>
    </section>
  );
}

interface Handlers { onStop(): void; onRestart(): void }

export function CourierPanel({ run, ...handlers }: { run: Extract<CourierReading, { energy: number }> } & Handlers) {
  const w = useTexts(), hurry = run.left < HURRY, clock = clockText(run.left);
  return (
    <section aria-label={w.title} className={`${panel} px-3.5 pb-3 pt-2`}>
      <div className="flex items-baseline gap-2.5 tabular-nums">
        <span data-testid="left" className={`text-[30px] font-extrabold leading-none tracking-[-0.02em] [@media(pointer:coarse)]:text-2xl ${hurry ? "text-[#ff9f8a]" : ""}`}>{hurry ? clock : clock.slice(0, -2)}</span>
        <span role="img" aria-label={fmt(w.delivered, { n: run.done, total: PARCELS })} className="ml-auto text-2xl font-extrabold leading-none [@media(pointer:coarse)]:text-xl">{run.done}<span className="text-base font-bold opacity-65">/{PARCELS}</span></span>
      </div>
      <Meter energy={run.energy} spent={run.spent} />
      {run.phase === "plan" && <p className="mt-2 text-sm font-medium leading-snug">{w.plan}</p>}
      <Controls {...handlers} />
    </section>
  );
}

export function CourierResult({ run, onStop, onRestart, onNew }: { run: Extract<CourierReading, { phase: "over" }>; onNew(): void } & Handlers) {
  const w = useTexts(), common = useLanguage().ui.world.workshop.race, Icon = run.won ? PackageCheck : PackageX;
  return (
    <section aria-label={w.title} className={`${panel} px-4 pb-3 pt-3.5`}>
      <div className="flex items-center gap-3.5">
        <Icon aria-hidden="true" className={`size-11 shrink-0 ${run.won ? "text-[#f5c451]" : "text-[#ff9f8a]"}`} strokeWidth={1.75} />
        <div>
          <p className="text-xl font-extrabold leading-tight">{run.won ? w.won : w.lost}</p>
          <p className="text-sm font-semibold tabular-nums">{run.won ? fmt(w.left, { s: seconds(run.left) }) : fmt(w.delivered, { n: run.done, total: PARCELS })}</p>
        </div>
      </div>
      {run.record && <p className="mt-2.5 text-sm font-semibold">{w.record}</p>}
      <Goals inTime={run.won} spare={run.won && run.left >= SPARE} />
      <div className="-mx-1 mt-3 grid grid-cols-[1fr_auto] gap-y-1">
        <button type="button" onClick={onRestart} className="pointer-events-auto col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
          <RotateCcw aria-hidden="true" className="size-4" />{common.restart}
        </button>
        <button type="button" onClick={onNew} className={`${action} min-h-11 px-3`}><Shuffle aria-hidden="true" className="size-4" />{w.fresh}</button>
        <button type="button" onClick={onStop} className={`${action} min-h-11 px-3`}><X aria-hidden="true" className="size-4" />{common.close}</button>
      </div>
    </section>
  );
}
