"use client";

import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { ChevronUp, X } from "lucide-react";
import { motion } from "motion/react";
import { GateContent, gateTitle } from "@/components/hud/gate-content";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { hex } from "@/world/palette";
import { workshopStore } from "@/world/workshop/areas";
import { AREAS, type AreaKey } from "@/world/workshop/net";
import { AREA_COLORS } from "./shapes";
import { cardLift, liftFor } from "./card-lift";
import { useWorkshop } from "./useWorkshop";

/** The shared card content is written for dark panels; on paper its inks turn around. */
const PAPER = {
  "--color-ink-50": "#2b2320", "--color-ink-200": "#453a34", "--color-ink-300": "#66564b", "--color-ink-950": "#fff5e0", "--color-white": "#2b2320",
} as Record<string, string>;

export function WorkshopCard() {
  const lang = useLanguage(), card = useWorkshop((s) => s.card);
  const area = card && AREAS.find((a) => a.key === card)!;
  const place = area ? fmt(lang.ui.world.workshop.area, { n: area.index + 1, name: lang.ui.world.gates[area.key] }) : "";
  return (
    <>
      {/* Always there, so screen readers hear each card open. */}
      <p role="status" className="sr-only">{area && `${place}: ${gateTitle(area.key, lang)}`}</p>
      {area && <Card key={area.key} area={area.key} index={area.index} place={place} />}
    </>
  );
}

const round = "grid size-11 shrink-0 place-items-center rounded-full text-[#453a34] hover:bg-[#2b2320]/10 hover:text-[#2b2320]";

/** Not modal: the rider keeps riding while it is open. On touch screens it opens as a strip that can be unfolded. */
function Card({ area, index, place }: { area: AreaKey; index: number; place: string }) {
  const lang = useLanguage(), hud = lang.ui.world.hud, reduce = usePrefersReducedMotion();
  const titleId = useId(), bodyId = useId();
  const [open, setOpen] = useState(false);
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
  const color = hex(AREA_COLORS[index]);
  return (
    <motion.aside
      ref={card}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      style={{ ...PAPER, "--gate": color } as CSSProperties}
      initial={reduce ? false : { opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      className={cn(
        "fixed right-[18px] top-[18px] z-30 flex max-h-[calc(100dvh-120px)] w-[min(400px,calc(100%-32px))] flex-col rounded-xl border-l-8 border-[var(--gate)] bg-[#fff5e0] text-[#2b2320] shadow-[0_10px_30px_rgba(43,35,32,.3)]",
        "[@media(pointer:coarse)]:right-3 [@media(pointer:coarse)]:bottom-[calc(92px+env(safe-area-inset-bottom))] [@media(pointer:coarse)]:top-auto [@media(pointer:coarse)]:max-h-[44dvh] [@media(pointer:coarse)]:w-[min(400px,calc(100%-24px))] [@media(pointer:coarse)_and_(orientation:landscape)]:w-[min(400px,calc(50%-64px))]",
      )}
    >
      <header className="flex shrink-0 items-start gap-1 py-3 pl-5 pr-2 [@media(pointer:coarse)]:items-center [@media(pointer:coarse)]:py-1.5 [@media(pointer:coarse)]:pl-3.5">
        <div className="min-w-0 flex-1 pt-1.5 [@media(pointer:coarse)]:pt-0">
          <p className="text-sm font-bold text-[var(--gate)]">{place}</p>
          <h2 id={titleId} className="mt-0.5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-balance [@media(pointer:coarse)]:truncate [@media(pointer:coarse)]:text-lg">{gateTitle(area, lang)}</h2>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={bodyId} aria-label={open ? hud.hideDetails : hud.details} className={cn(round, "hidden [@media(pointer:coarse)]:grid")}>
          <ChevronUp aria-hidden="true" className={cn("size-6 transition-transform", open && "rotate-180")} />
        </button>
        <button type="button" onClick={() => workshopStore.closeCard()} aria-label={hud.close} className={round}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <div id={bodyId} className={cn("flex flex-col gap-3 overflow-y-auto overscroll-contain pb-5 pl-5 pr-4", !open && "[@media(pointer:coarse)]:hidden")}>
        <GateContent gate={area} />
      </div>
    </motion.aside>
  );
}
