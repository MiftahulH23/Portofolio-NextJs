"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { fmt } from "@/lib/format";
import { kmh } from "@/world/bike";
import { hex } from "@/world/palette";
import { nearestArea } from "@/world/workshop/map-view";
import { hears } from "@/world/workshop/areas";
import { AREAS } from "@/world/workshop/net";
import type { RideRef } from "./ride-ref";
import { AREA_COLORS } from "./shapes";
import { useWorkshop } from "./useWorkshop";
import { WorkshopMinimap } from "./WorkshopMinimap";

function read({ state: { bike }, played }: RideRef) {
  const key = hears(bike.x, bike.z);
  return { speed: kmh(bike.v), near: nearestArea(bike.x, bike.z), bell: key !== null && !played.has(key) };
}
type Reading = ReturnType<typeof read>;
const same = (a: Reading, b: Reading) => a.speed === b.speed && a.bell === b.bell && a.near.key === b.near.key && a.near.distance === b.near.distance;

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
  // With reduced motion the machines stay still, so there is no show to promise.
  const still = usePrefersReducedMotion();
  const { speed, near, bell } = useReading(ride), name = ui.world.gates[near.key], w = ui.world.workshop;
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-[calc(14px+env(safe-area-inset-top))] z-20 flex flex-col items-center gap-2 px-4 [@media(pointer:coarse)]:items-start">
        <p className={`${plate} flex items-center gap-2.5 py-1.5 pl-1.5 pr-3.5 text-[15px] font-bold tabular-nums`}>
          <span aria-hidden="true" style={{ background: hex(AREA_COLORS[near.index]) }} className="grid size-7 place-items-center rounded-full text-sm text-[#fff5e0]">{near.index + 1}</span>
          <span>{fmt(w.near, { name, m: near.distance })}</span>
        </p>
        {bell && !still && (
          <p className={`${plate} max-w-[min(100%,60vw)] px-3.5 py-1.5 text-sm font-semibold`}>
            <span className="[@media(pointer:coarse)]:hidden">{w.bellKey}</span>
            <span className="hidden [@media(pointer:coarse)]:inline">{w.bellTouch}</span>
          </p>
        )}
      </div>
      <div className="pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] left-[18px] z-20 [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:left-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(14px+env(safe-area-inset-top))]">
        <WorkshopMinimap ride={ride} />
      </div>
      <p aria-hidden="true" className={`${plate} pointer-events-none fixed bottom-[calc(18px+env(safe-area-inset-bottom))] right-[18px] z-20 px-4 py-2 font-extrabold leading-none [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:top-[calc(120px+env(safe-area-inset-top))] [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:py-1.5`}>
        <span className="text-[40px] tabular-nums tracking-[-0.03em] [@media(pointer:coarse)]:text-xl">{speed}</span>
        <span className="ml-1.5 text-sm font-semibold [@media(pointer:coarse)]:text-xs">{ui.world.hud.speed}</span>
      </p>
      <p className="sr-only">{fmt(w.visited, { n: visited, total: AREAS.length })}</p>
      <p role="status" className="sr-only">{`${w.nearLabel}: ${name}`}</p>
    </>
  );
}
