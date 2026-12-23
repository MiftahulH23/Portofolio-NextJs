"use client";

import { worldStore } from "@/world/store";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronUp, Pin, X } from "lucide-react";
import { motion } from "motion/react";
import { GateContent, gateTitle } from "@/components/hud/gate-content";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { gateStyle } from "@/lib/gate-color";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AREAS, type AreaKey } from "@/world/workshop/net";
import { cardLift, liftFor } from "./card-lift";
import { letGo } from "./let-go";
import { useWorkshop } from "./useWorkshop";

export function WorkshopCard() {
  const lang = useLanguage(), card = useWorkshop((s) => s.card);
  const area = card && AREAS.find((a) => a.key === card)!;
  const place = area ? fmt(lang.ui.world.workshop.area, { n: area.index + 1, name: lang.ui.world.gates[area.key] }) : "";
  return (
    <>
      {/* Always there, so screen readers hear each card open. */}
      <p role="status" className="sr-only">{area && `${place}: ${gateTitle(area.key, lang)}`}</p>
      {area && <Card key={area.key} area={area.key} place={place} />}
    </>
  );
}

const round = "grid size-11 shrink-0 place-items-center rounded-full text-ink-200 hover:bg-white/10 hover:text-ink-50";

/** How long a card stays, unless it is kept. */
const STAYS = 5000;
/** Closes the card when its time is up; the clock stands still while `waits`, and starts afresh after `kept`. */
function useLeave(kept: boolean, waits: boolean) {
  const left = useRef(STAYS);
  useEffect(() => {
    if (kept) left.current = STAYS;
    if (kept || waits) return;
    const began = performance.now(), timer = setTimeout(() => worldStore.closeCard(), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (performance.now() - began));
    };
  }, [kept, waits]);
}

/** Not modal: the rider keeps riding while it is open. On touch screens it opens as a strip that can be unfolded. */
function Card({ area, place }: { area: AreaKey; place: string }) {
  const lang = useLanguage(), hud = lang.ui.world.hud, reduce = usePrefersReducedMotion();
  const titleId = useId(), bodyId = useId();
  const [open, setOpen] = useState(false), [kept, setKept] = useState(false), [over, setOver] = useState(false), [inside, setInside] = useState(false);
  useLeave(kept, over || inside);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    // Offsets rather than the drawn box, which is still sliding in.
    const measure = () => {
      const { offsetLeft: left, offsetWidth, offsetTop: top } = card.current!;
      cardLift.now = window.matchMedia("(pointer: coarse)").matches ? liftFor({ left, right: left + offsetWidth, top }, window.innerWidth, window.innerHeight) : 0;
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      cardLift.now = 0;
    };
  }, [open]);
  return (
    <motion.aside
      ref={card}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      style={gateStyle(area)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOver(true)}
      onPointerLeave={() => setOver(false)}
      // Those who came with the keyboard have the time they need.
      onFocus={(e) => setInside(e.target.matches(":focus-visible"))}
      onBlur={() => setInside(false)}
      initial={reduce ? false : { opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      className={cn(
        "fixed right-[18px] top-[74px] z-30 flex max-h-[calc(100dvh-176px)] w-[min(400px,calc(100%-32px))] flex-col overflow-hidden rounded-xl bg-[#1d191d]/95 text-ink-50 shadow-[0_10px_30px_rgba(0,0,0,.45)]",
        "[@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:bottom-[calc(92px+env(safe-area-inset-bottom))] [@media(pointer:coarse)]:top-auto [@media(pointer:coarse)]:max-h-[44dvh] [@media(pointer:coarse)]:w-[min(400px,calc(100%-24px))] [@media(pointer:coarse)_and_(orientation:landscape)]:w-[min(400px,calc(50%-64px))]",
      )}
    >
      <header className="flex shrink-0 items-start gap-1 py-3 pl-5 pr-2 [@media(pointer:coarse)]:items-center [@media(pointer:coarse)]:py-1.5 [@media(pointer:coarse)]:pl-3.5">
        <div className="min-w-0 flex-1 pt-1.5 [@media(pointer:coarse)]:pt-0">
          <p className="text-sm font-bold text-[var(--gate)]">{place}</p>
          <h2 id={titleId} className="mt-0.5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-balance [@media(pointer:coarse)]:truncate [@media(pointer:coarse)]:text-lg">{gateTitle(area, lang)}</h2>
        </div>
        <button
          type="button"
          aria-pressed={kept}
          title={hud.keep}
          onClick={(e) => {
            setKept(!kept);
            letGo(e);
          }}
          className={cn("inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:justify-center [@media(pointer:coarse)]:px-0", kept ? "bg-white/15 text-ink-50" : "text-ink-200 hover:bg-white/10 hover:text-ink-50")}
        >
          <Pin aria-hidden="true" className={cn("size-[18px]", kept && "fill-current")} />
          <span className="[@media(pointer:coarse)]:sr-only">{hud.keep}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            // Whoever unfolds it wants to read it.
            if (!open) setKept(true);
            setOpen(!open);
          }} aria-expanded={open} aria-controls={bodyId} aria-label={open ? hud.hideDetails : hud.details} className={cn(round, "hidden [@media(pointer:coarse)]:grid")}>
          <ChevronUp aria-hidden="true" className={cn("size-6 transition-transform", open && "rotate-180")} />
        </button>
        <button type="button" onClick={() => worldStore.closeCard()} aria-label={hud.close} className={round}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <div
        id={bodyId}
        // Reached with Tab, the arrows scroll it; after a click they steer the bike.
        role="region"
        aria-labelledby={titleId}
        tabIndex={0}
        data-scrolls=""
        onClick={(e) => e.target === e.currentTarget || document.activeElement === e.currentTarget ? letGo(e) : undefined}
        className={cn("flex flex-col gap-3 overflow-y-auto overscroll-contain pb-8 pl-5 pr-4 [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", !open && "[@media(pointer:coarse)]:hidden")}>
        <GateContent gate={area} />
      </div>
      {/* The time that is left. */}
      {!kept && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-[var(--gate)] motion-reduce:hidden" style={{ animation: `card-time ${STAYS}ms linear forwards`, animationPlayState: over || inside ? "paused" : "running" }} />}
    </motion.aside>
  );
}
