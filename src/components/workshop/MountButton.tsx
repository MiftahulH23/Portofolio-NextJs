"use client";

import { Bike, Footprints } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { letGo } from "./let-go";
import { mount, type RideRef } from "./ride-ref";
import { useWorkshop } from "./useWorkshop";

/** Gets off the bike and on again: with its key on a desktop, a round button by the sprint button on touch screens. */
export function MountButton({ ride, afoot, talking }: { ride: RideRef; afoot: boolean; talking: boolean }) {
  const { ui } = useLanguage(), card = useWorkshop((s) => s.card), w = ui.world.workshop.mount, label = afoot ? w.on : w.off, Icon = afoot ? Bike : Footprints;
  return (
    <button
      type="button"
      onClick={(e) => {
        mount(ride);
        letGo(e);
      }}
      className={`fixed right-[18px] z-20 inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-[#1d191d]/90 px-3.5 text-sm font-semibold text-[#f6ead6] shadow-[0_4px_16px_rgba(0,0,0,.35)] hover:bg-[#352c31] ${afoot ? "bottom-[calc(18px+env(safe-area-inset-bottom))]" : "bottom-[calc(86px+env(safe-area-inset-bottom))]"} [@media(pointer:coarse)]:bottom-[calc(92px+env(safe-area-inset-bottom))] [@media(pointer:coarse)]:right-[88px] [@media(pointer:coarse)]:z-30 [@media(pointer:coarse)]:size-14 [@media(pointer:coarse)]:justify-center [@media(pointer:coarse)]:rounded-full [@media(pointer:coarse)]:p-0 ${card || talking ? "[@media(pointer:coarse)]:hidden" : ""}`}
    >
      <kbd aria-hidden="true" className="rounded-md border border-[#fff1dc]/30 px-2 py-0.5 font-mono text-xs [@media(pointer:coarse)]:hidden">F</kbd>
      <Icon aria-hidden="true" className="hidden size-6 [@media(pointer:coarse)]:block" />
      <span className="[@media(pointer:coarse)]:sr-only">{label}</span>
    </button>
  );
}
