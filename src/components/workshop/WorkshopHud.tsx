"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { kmh } from "@/world/bike";
import { hex } from "@/world/palette";
import { nearestArea } from "@/world/workshop/map-view";
import { hears } from "@/world/workshop/areas";
import { AREAS } from "@/world/workshop/net";
import { stateOf } from "@/world/workshop/games/game";
import { clockText, GamePanel, type GameReading, GameResult, type ResultReading } from "./GamePanel";
import { type RideRef, stopGame } from "./ride-ref";
import { AREA_COLORS } from "./shapes";
import { useWorkshop } from "./useWorkshop";
import { WorkshopMinimap } from "./WorkshopMinimap";

function read({ state: { bike }, referee, games }: RideRef) {
  const { play, result } = referee, area = play || result ? null : hears(bike.x, bike.z);
  const game: GameReading | null = play && { key: play.game.key, done: play.state.done, total: play.game.total, clock: Math.floor(play.seconds), carrying: stateOf(referee, "letters")?.carrying != null };
  const over: ResultReading | null = result && { key: result.key, seconds: result.seconds, best: result.best, record: result.record };
  return { speed: kmh(bike.v), near: nearestArea(bike.x, bike.z), offer: (area && games[area]?.key) ?? null, game, over };
}
type Reading = ReturnType<typeof read>;
const same = (a: Reading, b: Reading) => JSON.stringify(a) === JSON.stringify(b);

/** The ride changes every frame; the panel only when a number it shows does. */
function useReading(ride: RideRef) {
  const [reading, setReading] = useState(() => read(ride));
  useEffect(() => {
    let raf = 0, last = -Infinity;
    const look = (t: number) => {
      raf = requestAnimationFrame(look);
      if (t - last < 120) return;
      last = t;
      const next = read(ride);
      setReading((now) => (same(now, next) ? now : next));
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
  }, [ride]);
  return reading;
}

const plate = "rounded-xl bg-[#fff5e0]/95 text-[#2b2320] shadow-[0_4px_14px_rgba(43,35,32,.22)]";

export function WorkshopHud({ ride }: { ride: RideRef }) {
  const { ui } = useLanguage();
  const visited = useWorkshop((s) => s.visited.length);
  const { speed, near, offer, game, over } = useReading(ride), name = ui.world.gates[near.key], w = ui.world.workshop;
  const said = game ? fmt(w.gameProgress, { title: w.games[game.key].title, done: game.done, total: game.total })
    : over ? fmt(w.gameDone, { title: w.games[over.key].title, time: clockText(over.seconds, true) }) : `${w.nearLabel}: ${name}`;
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-[calc(14px+env(safe-area-inset-top))] z-20 flex flex-col items-center gap-2 px-4 [@media(pointer:coarse)]:items-start">
        <p className={`${plate} flex items-center gap-2.5 py-1.5 pl-1.5 pr-3.5 text-[15px] font-bold tabular-nums`}>
          <span aria-hidden="true" style={{ background: hex(AREA_COLORS[near.index]) }} className="grid size-7 place-items-center rounded-full text-sm text-[#fff5e0]">{near.index + 1}</span>
          <span>{fmt(w.near, { name, m: near.distance })}</span>
        </p>
        {offer && (
          <p className={`${plate} max-w-[min(100%,60vw)] px-3.5 py-1.5 text-sm font-semibold`}>
            <span className="[@media(pointer:coarse)]:hidden">{fmt(w.play, w.games[offer])}</span>
            <span className="hidden [@media(pointer:coarse)]:inline">{fmt(w.playTouch, w.games[offer])}</span>
          </p>
        )}
        {game && <GamePanel game={game} onStop={() => stopGame(ride)} />}
        {over && <GameResult result={over} />}
      </div>
      <div className="pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] left-[18px] z-20 [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:left-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(14px+env(safe-area-inset-top))]">
        <WorkshopMinimap ride={ride} />
      </div>
      <p aria-hidden="true" className={`${plate} pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] right-[18px] z-20 px-4 py-2 font-extrabold leading-none [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(120px+env(safe-area-inset-top))] [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:py-1.5`}>
        <span className="text-[40px] tabular-nums tracking-[-0.03em] [@media(pointer:coarse)]:text-xl">{speed}</span>
        <span className="ml-1.5 text-sm font-semibold [@media(pointer:coarse)]:text-xs">{ui.world.hud.speed}</span>
      </p>
      <p className="sr-only">{fmt(w.visited, { n: visited, total: AREAS.length })}</p>
      <p role="status" className="sr-only">{said}</p>
    </>
  );
}
