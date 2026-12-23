"use client";

import { ChevronsUp } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { getRuntime } from "@/world/runtime";
import { useWorkshop } from "./useWorkshop";

/** Held to sprint, above the ride button on touch screens; it pedals as well, so one thumb is enough. */
export function SprintButton() {
  const { ui } = useLanguage(), card = useWorkshop((s) => s.card);
  const set = (on: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    const { input } = getRuntime();
    input.boost = input.gas = on;
    e.currentTarget.dataset.on = String(on);
    if (on) e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  if (card) return null;
  return (
    <button
      type="button"
      aria-label={ui.world.workshop.race.sprint}
      onPointerDown={set(true)}
      onPointerUp={set(false)}
      onPointerCancel={set(false)}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] right-5 z-30 hidden size-14 touch-none select-none place-items-center rounded-full border-2 border-[#f3b45c]/70 bg-[#05050a]/85 text-[#f3b45c] data-[on=true]:bg-[#f3b45c] data-[on=true]:text-[#231a16] [@media(pointer:coarse)]:grid"
    >
      <ChevronsUp aria-hidden="true" className="pointer-events-none size-6" strokeWidth={2.5} />
    </button>
  );
}
