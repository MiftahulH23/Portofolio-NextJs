"use client";

import { useLanguage } from "@/context/LanguageContext";
import { talks } from "@/content/talks";
import { fmt } from "@/lib/format";
import { kmh } from "@/world/bike";
import { hex } from "@/world/palette";
import { nearestArea } from "@/world/workshop/map-view";
import { hears } from "@/world/workshop/areas";
import { AREAS } from "@/world/workshop/net";
import { atStart } from "@/world/workshop/race/course";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { atPost } from "@/world/workshop/courier/addresses";
import { CourierPanel, CourierResult, CourierStart, readCourier, useCourierNews } from "./CourierPanel";
import { FlowPanel, FlowStart } from "./FlowPanel";
import { atLake } from "@/world/workshop/lanterns";
import { LanternNotice, LanternPanel, useLanternNews } from "./LanternPanel";
import { RaceStart } from "./RaceStart";
import { RacePanel, RaceResult, readRace, StartCount, useRaceNews } from "./RacePanel";
import { atTower, beginCourier, beginRace, canMount, chooseLevel, endCourier, endRace, endTalk, play, type RideRef, visitor } from "./ride-ref";
import { AREA_COLORS } from "./shapes";
import { TalkOffer, TalkPanel } from "./TalkPanel";
import { MountButton } from "./MountButton";
import { useReading } from "./use-reading";
import { useWorkshop } from "./useWorkshop";
import { WorkshopMinimap } from "./WorkshopMinimap";

function read(ride: RideRef) {
  const { race, best, played, settings } = ride, { x, z, v } = visitor(ride), start = atStart(x, z), machine = hears(x, z);
  return {
    afoot: ride.walk !== null, talk: ride.talk, talker: ride.talker, mountable: canMount(ride), speed: kmh(v), near: nearestArea(x, z), race: readRace(ride), courier: readCourier(ride), log: ride.log.get(), flow: ride.flow !== null, solved: ride.flowLog.get(), lanterns: ride.lanterns, fresh: ride.notice > 0 ? ride.lanterns.filter(Boolean).length : null, choice: settings.get(), best: best.load()?.seconds ?? null,
    offer: race || ride.courier || ride.flow ? null : start ? "race" as const : atPost(x, z) ? "courier" as const : atTower(x, z) ? "flow" as const : atLake(x, z) && !ride.fete ? "lanterns" as const : machine && !played.has(machine) ? "bell" as const : null,
  };
}

const plate = "rounded-xl bg-[#1d191d]/90 text-[#f6ead6] shadow-[0_4px_16px_rgba(0,0,0,.35)]";

export function WorkshopHud({ ride }: { ride: RideRef }) {
  const { ui, lang } = useLanguage();
  const visited = useWorkshop((s) => s.visited.length);
  // With reduced motion the machines stay still, so there is no show to promise.
  const still = usePrefersReducedMotion();
  const { afoot, talk, talker, mountable, speed, near, offer, race, best, choice, courier, log, flow, solved, lanterns, fresh } = useReading(ride, read), name = ui.world.gates[near.key], w = ui.world.workshop;
  const raceNews = useRaceNews(race), courierNews = useCourierNews(courier), lanternNews = useLanternNews(fresh), news = [raceNews ?? courierNews, lanternNews, !talk && talker ? fmt(w.talk.start, { who: talks[lang][talker].who }) : null].filter(Boolean).join(" ") || null, hint = offer === "bell" && !still && !talk && !talker;
  const handlers = { onStop: () => endRace(ride), onRestart: () => beginRace(ride) };
  const post = { onStop: () => endCourier(ride), onRestart: () => beginCourier(ride, true) };
  const under = (race && race.phase !== "over") || (courier && courier.phase !== "over");
  return (
    <>
      {/* During a race or a delivery the panel keeps to the side, off the road and the arches. */}
      <div className={`pointer-events-none fixed inset-x-0 top-[calc(14px+env(safe-area-inset-top))] z-20 flex flex-col gap-2 px-4 [@media(pointer:coarse)]:items-start ${offer === "race" || offer === "courier" || offer === "flow" || offer === "lanterns" || under ? "items-start" : "items-center"}`}>
        {!under && !flow && (
          <p className={`${plate} flex items-center gap-2.5 py-1.5 pl-1.5 pr-3.5 text-[15px] font-bold tabular-nums`}>
            <span aria-hidden="true" style={{ background: hex(AREA_COLORS[near.index]) }} className="grid size-7 place-items-center rounded-full text-sm text-[#fff5e0]">{near.index + 1}</span>
            <span>{fmt(w.near, { name, m: near.distance })}</span>
          </p>
        )}
        {lanternNews && !flow && <LanternNotice text={lanternNews} />}
        {hint && (
          <p className={`${plate} max-w-[min(100%,60vw)] px-3.5 py-1.5 text-sm font-semibold`}>
            <span className="[@media(pointer:coarse)]:hidden">{afoot ? w.waveKey : w.bellKey}</span>
            <span className="hidden [@media(pointer:coarse)]:inline">{afoot ? w.waveTouch : w.bellTouch}</span>
          </p>
        )}
        {offer === "race" && <RaceStart choice={choice} best={best} onLevel={(level) => chooseLevel(ride, level)} onGhost={(ghost) => ride.settings.set({ ghost })} onStart={handlers.onRestart} />}
        {race && (race.phase === "over" ? <RaceResult race={race} best={best} {...handlers} /> : <RacePanel race={race} {...handlers} />)}
        {offer === "courier" && <CourierStart log={log} onStart={() => play(ride)} />}
        {offer === "lanterns" && <LanternPanel lit={lanterns} onFete={() => play(ride)} />}
        {offer === "flow" && <FlowStart solved={solved} onStart={() => play(ride)} />}
        {courier && (courier.phase === "over" ? <CourierResult run={courier} {...post} onNew={() => beginCourier(ride)} /> : <CourierPanel run={courier} {...post} />)}
      </div>
      {race && <StartCount race={race} />}
      {flow && <FlowPanel ride={ride} />}
      {talk ? <TalkPanel talk={talk} onNext={() => play(ride)} onClose={() => endTalk(ride)} /> : talker && !race && !courier && <TalkOffer who={talker} onStart={() => play(ride)} />}
      <div className="pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] left-[18px] z-20 [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:left-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(14px+env(safe-area-inset-top))]">
        <WorkshopMinimap ride={ride} />
      </div>
      {mountable && <MountButton ride={ride} afoot={afoot} talking={talk !== null} />}
      {!afoot && <p aria-hidden="true" className={`${plate} pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] right-[18px] z-20 px-4 py-2 font-extrabold leading-none [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(120px+env(safe-area-inset-top))] [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:py-1.5`}>
        <span className="text-[40px] tabular-nums tracking-[-0.03em] [@media(pointer:coarse)]:text-xl">{speed}</span>
        <span className="ml-1.5 text-sm font-semibold [@media(pointer:coarse)]:text-xs">{ui.world.hud.speed}</span>
      </p>}
      <p className="sr-only">{fmt(w.visited, { n: visited, total: AREAS.length })}</p>
      <p role="status" className="sr-only">{news ?? `${w.nearLabel}: ${name}`}</p>
    </>
  );
}
