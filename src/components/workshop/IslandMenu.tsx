"use client";

import { type MouseEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Ellipsis, Languages, Volume2, VolumeX, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { RINGKAS } from "@/lib/site";
import { worldStore } from "@/world/store";

const useMuted = () => useSyncExternalStore(worldStore.subscribe, () => worldStore.getState().muted, () => false);
const toggleSound = () => worldStore.toggleMute();
/** After a click the keys belong to the bike again; those who use the keyboard keep their place. */
const letGo = (e: MouseEvent) => e.detail > 0 && (document.activeElement as HTMLElement | null)?.blur();

const plate = "bg-[#1d191d]/90 text-[#f6ead6] shadow-[0_4px_16px_rgba(0,0,0,.35)]";
const item = "inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold hover:bg-white/12";
const row = "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-semibold hover:bg-white/10";

/** Sound, language and the way to the compact version; on touch screens folded behind one button. */
export function IslandMenu() {
  const { ui, toggleLanguage } = useLanguage(), h = ui.world.hud, muted = useMuted();
  const Sound = muted ? VolumeX : Volume2;
  return (
    <div onClick={letGo}>
      <div className={`fixed right-[18px] top-[18px] z-30 flex rounded-full [@media(pointer:coarse)]:hidden ${plate}`}>
        <button type="button" onClick={toggleSound} aria-label={muted ? h.unmute : h.mute} className={item}><Sound aria-hidden="true" className="size-5" /></button>
        <button type="button" onClick={toggleLanguage} aria-label={h.switchLang} className={item}>{h.langLabel}</button>
        <Link href={RINGKAS} className={item}>{h.compact}</Link>
      </div>
      <Folded />
    </div>
  );
}

function Folded() {
  const { ui, toggleLanguage } = useLanguage(), h = ui.world.hud, muted = useMuted();
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    // Caught on its way down, so it does not reach the game, which would stop.
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (box.current?.contains(document.activeElement)) button.current?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  const Sound = muted ? VolumeX : Volume2, Icon = open ? X : Ellipsis;
  return (
    <div ref={box} className="fixed right-3 top-[calc(166px+env(safe-area-inset-top))] z-30 hidden [@media(pointer:coarse)]:block [@media(pointer:coarse)_and_(orientation:landscape)]:right-[124px] [@media(pointer:coarse)_and_(orientation:landscape)]:top-[calc(14px+env(safe-area-inset-top))]">
      <button ref={button} type="button" onClick={() => setOpen((o) => !o)} aria-label={h.menu} aria-expanded={open} className={`grid size-11 place-items-center rounded-xl ${plate}`}>
        <Icon aria-hidden="true" className="size-5" />
      </button>
      {open && (
        <div className={`absolute right-0 top-full mt-2 w-60 rounded-xl p-1.5 ${plate}`}>
          <button type="button" role="switch" aria-checked={!muted} aria-label={h.sound} onClick={toggleSound} className={row}>
            <Sound aria-hidden="true" className="size-5" /><span className="flex-1">{h.sound}</span>
            <span aria-hidden="true" className={`relative h-6 w-10 rounded-full ${muted ? "bg-white/20" : "bg-[#f3b45c]"}`}><span className={`absolute top-0.5 size-5 rounded-full bg-white ${muted ? "left-0.5" : "left-[18px]"}`} /></span>
          </button>
          <button type="button" onClick={toggleLanguage} aria-label={h.switchLang} className={row}><Languages aria-hidden="true" className="size-5" /><span className="flex-1">{h.language}</span>{h.langLabel}</button>
          <Link href={RINGKAS} className={row}><ArrowUpRight aria-hidden="true" className="size-5" />{h.compact}</Link>
        </div>
      )}
    </div>
  );
}
