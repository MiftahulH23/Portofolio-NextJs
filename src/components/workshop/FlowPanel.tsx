"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CircleCheck, Database, Globe, LayoutTemplate, type LucideIcon, Play, RotateCcw, Shuffle, Waypoints, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { fmt } from "@/lib/format";
import { type Board, boardOf, type FlowLevel, type Link, linksOf, spent, STATIONS, trace, turned } from "@/world/workshop/flow/flow";
import { getAudio } from "../world/audio";
import { action, panel } from "./RacePanel";
import { endFlow, flowed, type RideRef } from "./ride-ref";

const LEVELS: readonly FlowLevel[] = [1, 2, 3];
const ICONS: readonly LucideIcon[] = [Globe, LayoutTemplate, Waypoints, Database];
const NAMES = ["Browser", "Front-End", "API", "Database"] as const;
const draw = (level: FlowLevel) => boardOf(level, Math.floor(Math.random() * 1e6));
type Drawn = ReturnType<typeof draw>;
interface Game { level: FlowLevel; /** As it was drawn, to start over from. */ drawn: Drawn; board: Board; /** Counts the boards, so a new one starts at its first piece. */ n: number }
const deal = (level: FlowLevel, drawn: Drawn, n: number): Game => ({ level, drawn, board: drawn.board, n });
/** This many turns left or fewer are shown in red. */
const FEW = 3;
const useTexts = () => useLanguage().ui.world.workshop.flow;

/** At the tower: what it is about, and the way in. */
export function FlowStart({ solved, onStart }: { solved: readonly FlowLevel[]; onStart(): void }) {
  const w = useTexts();
  return (
    <section aria-label={w.title} className={`${panel} px-3.5 pb-3.5 pt-2.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-extrabold leading-tight">{w.title}</h2>
        {solved.length > 0 && <p className="text-sm font-semibold text-[#f0b45a]">{fmt(w.count, { n: solved.length, total: LEVELS.length })}</p>}
      </div>
      <p className="mt-1 text-sm font-medium leading-snug">{w.about}</p>
      <button type="button" onClick={onStart} className="pointer-events-auto mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]">
        <Play aria-hidden="true" className="size-4 fill-current" />{w.start}
        <kbd aria-hidden="true" className="rounded border border-black/30 px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden">{w.space}</kbd>
      </button>
    </section>
  );
}

const main = "flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[#f3b45c] px-4 text-sm font-bold text-[#231a16] hover:bg-[#ffc677]";
const EDGE = [[50, 0], [100, 50], [50, 100], [0, 50]] as const;
/** A line between two sides; from one side to the middle where data starts or ends. */
const line = ([a, b]: Link) => `M${EDGE[a].join(" ")}${a === b ? "L50 50" : (a + 2) % 4 === b ? `L${EDGE[b].join(" ")}` : `Q50 50 ${EDGE[b].join(" ")}`}`;

function Piece({ links, turns, lit, still }: { links: readonly Link[]; turns: number; lit: readonly number[]; still: boolean }) {
  // The line on top is drawn last, with a gap around it, so a crossing reads as two ways.
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full" style={{ transform: `rotate(${turns * 90}deg)`, transition: still ? undefined : "transform .16s cubic-bezier(.2,.8,.2,1)" }}>
      {links.map((l, i) => (
        <g key={i} fill="none">
          {i > 0 && <path d={line(l)} stroke="#2b2529" strokeWidth={34} />}
          <path d={line(l)} stroke={lit.includes(i) ? "#f3b45c" : "#75696f"} strokeWidth={20} />
          {lit.includes(i) && <path d={line(l)} stroke="#fff3d6" strokeWidth={6} />}
        </g>
      ))}
    </svg>
  );
}

function Grid({ board, lit, onTurn }: { board: Board; lit: ReadonlyMap<number, number[]>; onTurn(cell: number): void }) {
  const w = useTexts(), still = usePrefersReducedMotion(), grid = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), { cols, rows, tiles } = board;
  // Arrow keys work as soon as the board is there.
  useEffect(() => (grid.current?.children[0] as HTMLElement | undefined)?.focus(), []);
  const walk = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const clamp = (n: number, most: number) => Math.min(most - 1, Math.max(0, n)), next = clamp((at % cols) + step[0], cols) + clamp(Math.floor(at / cols) + step[1], rows) * cols;
    (grid.current!.children[next] as HTMLElement).focus();
  };
  return (
    <div ref={grid} role="group" aria-label={w.board} onKeyDown={walk} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {tiles.map((tile, i) => {
        const Icon = tile.station === null ? null : ICONS[tile.station], on = lit.get(i) ?? [];
        const ways = linksOf(tile).map(([a, b]) => (a === b ? w.sides[a] : `${w.sides[a]}–${w.sides[b]}`)).join(", ");
        const what = `${tile.station === null ? "" : `${NAMES[tile.station]}, `}${ways}${on.length ? `, ${w.carries}` : ""}`;
        return (
          <button
            key={i} type="button" tabIndex={i === at ? 0 : -1} onFocus={() => setAt(i)} onClick={() => onTurn(i)} aria-disabled={tile.station !== null || undefined}
            aria-label={`${fmt(w.cell, { row: Math.floor(i / cols) + 1, col: (i % cols) + 1 })}: ${what}`}
            className={`relative aspect-square touch-manipulation overflow-hidden rounded-md bg-[#2b2529] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#fff3d6] ${tile.station === null ? "hover:bg-[#3a3237]" : "cursor-default"}`}
          >
            <Piece links={tile.links} turns={tile.turns} lit={on} still={still} />
            {Icon && <span className={`absolute inset-[21%] grid place-items-center rounded-lg ${on.length ? "bg-[#f3b45c] text-[#231a16]" : "bg-[#f6ead6] text-[#231a16]"}`}><Icon aria-hidden="true" className="size-[62%]" /></span>}
          </button>
        );
      })}
    </div>
  );
}

/** The board itself. The rider waits meanwhile, and the tower beside it lights up as far as the data gets. */
export function FlowPanel({ ride }: { ride: RideRef }) {
  const w = useTexts(), close = useLanguage().ui.world.workshop.race.close, box = useRef<HTMLDivElement>(null);
  const [solved, setSolved] = useState(() => ride.flowLog.get());
  const [{ level, drawn, board, n }, setGame] = useState(() => {
    const first = LEVELS.find((l) => !ride.flowLog.get().includes(l)) ?? 1;
    return deal(first, draw(first), 0);
  });
  const now = useMemo(() => trace(board), [board]);
  const lit = useMemo(() => {
    const map = new Map<number, number[]>();
    for (const { cell, link } of now.lit) map.set(cell, [...(map.get(cell) ?? []), link]);
    return map;
  }, [now]);
  const left = drawn.limit - spent(board), out = left <= 0 && !now.done;
  const play = (to: FlowLevel, again?: Drawn) => {
    setGame(deal(to, again ?? draw(to), n + 1));
    flowed(ride, level, 1);
  };
  const turn = (cell: number) => {
    if (now.done || out) return;
    const next = turned(board, cell);
    if (next === board) return;
    const { reached } = trace(next), audio = getAudio();
    setGame({ level, drawn, board: next, n });
    flowed(ride, level, reached);
    if (reached === STATIONS) {
      audio.chime();
      setSolved(ride.flowLog.get());
    } else if (left === 1) audio.bump();
    else if (reached > now.reached) audio.pass();
    else audio.count();
  };
  // Keys stay in here: the arrows would steer and Space would ring the bell.
  const keys = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") return endFlow(ride);
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll<HTMLElement>("button:not([tabindex='-1']), input:checked")], i = all.indexOf(document.activeElement as HTMLElement), last = all.length - 1;
    if (e.shiftKey ? i > 0 : i >= 0 && i < last) return;
    e.preventDefault();
    all[e.shiftKey ? last : 0].focus();
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-start p-[18px] [@media(pointer:coarse)]:p-3 max-md:portrait:items-end max-md:portrait:justify-center">
      <div
        ref={box} role="dialog" aria-modal="true" aria-label={w.title} onKeyDown={keys}
        className="flex max-h-full w-[min(100%,460px)] flex-col gap-3 overflow-y-auto rounded-xl bg-[#1d191d]/95 p-4 text-[#f6ead6] shadow-[0_10px_30px_rgba(0,0,0,.45)] [@media(orientation:landscape)_and_(max-height:520px)]:grid [@media(orientation:landscape)_and_(max-height:520px)]:w-[min(100%,700px)] [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-[1fr_auto] [@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-[auto_1fr] [@media(orientation:landscape)_and_(max-height:520px)]:gap-x-4 [@media(orientation:landscape)_and_(max-height:520px)]:p-3"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold leading-tight">{w.title}</h2>
            <button type="button" aria-label={close} onClick={() => endFlow(ride)} className="-m-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><X aria-hidden="true" className="size-5" /></button>
          </div>
          <fieldset className="grid grid-cols-3 gap-1.5">
            <legend className="sr-only">{w.levels}</legend>
            {LEVELS.map((l) => (
              <label key={l} className="relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/8 px-1.5 text-sm font-bold hover:bg-white/14 has-checked:bg-[#f6ead6] has-checked:text-[#231a16] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#f3b45c]">
                <input type="radio" name="flow-level" aria-label={`${fmt(w.level, { n: l })}${solved.includes(l) ? `, ${w.solved}` : ""}`} checked={level === l} onChange={() => play(l)} className="absolute inset-0 cursor-pointer opacity-0" />
                {fmt(w.level, { n: l })}
                {solved.includes(l) && <CircleCheck aria-hidden="true" className="size-4 shrink-0 rounded-full bg-[#1d191d] text-[#8fe0b0]" />}
              </label>
            ))}
          </fieldset>
          <ol aria-label={w.order} className="flex items-start justify-between text-center text-xs font-semibold">
            {NAMES.map((name, i) => {
              const Icon = ICONS[i], on = i < now.reached;
              return (
                <li key={name} className="flex flex-1 flex-col items-center gap-1">
                  <span className={`grid size-8 place-items-center rounded-lg ${on ? "bg-[#f3b45c] text-[#231a16]" : "bg-white/12"}`}><Icon aria-hidden="true" className="size-4.5" /></span>
                  {name}
                </li>
              );
            })}
          </ol>
        </div>
        {/* As large as the height of the screen leaves room for. */}
        <div className="mx-auto w-[min(100%,calc(100dvh-336px))] [@media(orientation:landscape)_and_(max-height:520px)]:row-span-2 [@media(orientation:landscape)_and_(max-height:520px)]:w-[calc(100dvh-48px)]">
          <Grid key={`${level}-${n}`} board={board} lit={lit} onTurn={turn} />
        </div>
        <div className="flex min-w-0 flex-col justify-end gap-3">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p role="status" className="text-sm font-semibold leading-snug">{now.done ? w.done : out ? w.out : now.reached > 1 ? fmt(w.reached, { name: NAMES[now.reached - 1] }) : w.hint}</p>
            {!now.done && <p className="flex shrink-0 items-baseline gap-1.5 text-sm font-semibold">{w.turns}<span data-testid="turns" className={`text-2xl font-extrabold leading-none tabular-nums ${left <= FEW ? "text-[#ff9f8a]" : ""}`}>{left}</span></p>}
            {now.done && level < 3 && <button type="button" onClick={() => play((level + 1) as FlowLevel)} className={main}>{w.next}<ArrowRight aria-hidden="true" className="size-4" /></button>}
          </div>
          <div className="-mx-1 -my-1.5 flex justify-between gap-2">
            <button type="button" onClick={() => play(level, drawn)} className={out ? main : `${action} min-h-11 px-3`}><RotateCcw aria-hidden="true" className="size-4" />{w.over}</button>
            <button type="button" onClick={() => play(level)} className={`${action} min-h-11 px-3`}><Shuffle aria-hidden="true" className="size-4" />{w.fresh}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
