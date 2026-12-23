"use client";

import { Square, Trophy } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import type { GameKey } from "@/world/workshop/games/game";

/** What the panel shows of a game; times are in seconds. */
export interface GameReading { key: GameKey; done: number; total: number; clock: number; carrying: boolean }
export interface ResultReading { key: GameKey; seconds: number; best: number; record: boolean }

/** Minutes and seconds, with tenths for a result. */
export function clockText(seconds: number, tenths = false) {
  const whole = tenths ? Math.round(seconds * 10) / 10 : Math.floor(seconds), rest = whole % 60;
  return `${Math.floor(whole / 60)}:${tenths ? rest.toFixed(1).padStart(4, "0") : String(rest).padStart(2, "0")}`;
}

const plate = "max-w-[min(100%,420px)] rounded-xl bg-[#1d191d]/90 text-[#f6ead6] shadow-[0_4px_16px_rgba(0,0,0,.35)] [@media(pointer:coarse)]:max-w-[min(60vw,320px)]";

export function GamePanel({ game, onStop }: { game: GameReading; onStop: () => void }) {
  const w = useLanguage().ui.world.workshop, text = w.games[game.key];
  const goal = game.key === "letters" ? (game.carrying ? w.bringLetter : w.fetchLetter) : null;
  return (
    <section aria-label={text.title} className={`${plate} px-3.5 py-2.5`}>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-[15px] font-extrabold leading-tight">{text.title}</h2>
        <span className="font-mono text-sm font-bold tabular-nums">{clockText(game.clock)}</span>
        <button type="button" onClick={onStop} className="pointer-events-auto -my-1 -mr-1.5 flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-bold text-[#ffb09a] hover:bg-white/10 [@media(pointer:coarse)]:min-h-11">
          <Square aria-hidden="true" className="size-3 fill-current" />
          {w.stopGame}
        </button>
      </div>
      <p className="mt-0.5 text-sm font-semibold">
        {goal ?? (
          <>
            <span className="[@media(pointer:coarse)]:hidden">{text.goal}</span>
            <span className="hidden [@media(pointer:coarse)]:inline">{text.goalTouch}</span>
          </>
        )}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <span aria-hidden="true" className="flex flex-1 gap-1">
          {Array.from({ length: game.total }, (_, i) => <i key={i} className={`h-2 flex-1 rounded-full ${i < game.done ? "bg-[#f0b45a]" : "bg-white/20"}`} />)}
        </span>
        <span className="text-sm font-bold tabular-nums">{`${game.done}/${game.total}`}</span>
      </div>
    </section>
  );
}

export function GameResult({ result }: { result: ResultReading }) {
  const w = useLanguage().ui.world.workshop;
  return (
    <section aria-label={w.games[result.key].title} className={`${plate} flex items-center gap-3 px-4 py-3`}>
      <Trophy aria-hidden="true" className="size-7 shrink-0 text-[#f0b45a]" />
      <div>
        <p className="text-lg font-extrabold leading-tight tabular-nums">{fmt(w.gameTime, { time: clockText(result.seconds, true) })}</p>
        <p className="text-sm font-semibold tabular-nums">{result.record ? w.gameRecord : fmt(w.gameBest, { time: clockText(result.best, true) })}</p>
      </div>
    </section>
  );
}
