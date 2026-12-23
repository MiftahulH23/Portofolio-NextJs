"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, Check, MessageCircle, X } from "lucide-react";
import { talks } from "@/content/talks";
import { useLanguage } from "@/context/LanguageContext";
import { fmt } from "@/lib/format";
import { worldStore } from "@/world/store";
import type { Talk, TalkerId } from "@/world/workshop/talks";
import { useCardLift } from "./card-lift";
import { letGo } from "./let-go";

const dark = "bg-[#1d191d]/95 text-[#f6ead6] shadow-[0_10px_30px_rgba(0,0,0,.45)]";
const key = "rounded border px-1.5 font-mono text-xs font-medium [@media(pointer:coarse)]:hidden";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold";

/** Somebody nearby has something to tell. */
export function TalkOffer({ who, onStart }: { who: TalkerId; onStart(): void }) {
  const { lang, ui } = useLanguage(), w = ui.world.workshop.talk;
  return (
    <button
      type="button"
      onClick={(e) => {
        onStart();
        letGo(e);
      }}
      className={`${button} ${dark} fixed bottom-[calc(28px+env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 hover:bg-[#352c31] [@media(pointer:coarse)]:bottom-[calc(98px+env(safe-area-inset-bottom))] [@media(pointer:coarse)]:left-3 [@media(pointer:coarse)]:max-w-[calc(100%-172px)] [@media(pointer:coarse)]:translate-x-0`}
    >
      <kbd aria-hidden="true" className={`${key} border-[#fff1dc]/30`}>{w.enter}</kbd>
      <MessageCircle aria-hidden="true" className="size-[18px] shrink-0 text-[#f3b45c]" />
      <span>{fmt(w.start, { who: talks[lang][who].who })}</span>
    </button>
  );
}

/** What a resident says, a sentence at a time. Not modal: walking away ends it as well. */
export function TalkPanel({ talk, onNext, onClose }: { talk: Talk; onNext(): void; onClose(): void }) {
  const { lang, ui } = useLanguage(), w = ui.world.workshop.talk, { who, lines, opens } = talks[lang][talk.who], last = talk.line === lines.length - 1;
  const box = useRef<HTMLElement>(null);
  useCardLift(box, `${lang}${talk.who}${talk.line}`, true);
  const more = `${button} border border-[#f6ead6]/30 hover:bg-white/10`;
  return (
    <section
      ref={box}
      role="dialog"
      aria-modal="false"
      aria-label={who}
      onClick={letGo}
      className={`${dark} fixed inset-x-0 bottom-[calc(18px+env(safe-area-inset-bottom))] z-30 mx-auto w-[clamp(300px,calc(100%-460px),480px)] rounded-xl pb-3.5 pl-5 pr-3.5 pt-2 [@media(pointer:coarse)]:bottom-[calc(92px+env(safe-area-inset-bottom))] [@media(pointer:coarse)]:w-[min(480px,calc(100%-24px))]`}
    >
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1 text-sm font-bold text-[#f0b45a]">{who}</h2>
        <p className="text-sm font-semibold tabular-nums"><span aria-hidden="true">{`${talk.line + 1}/${lines.length}`}</span><span className="sr-only">{fmt(w.step, { n: talk.line + 1, total: lines.length })}</span></p>
        <button type="button" onClick={onClose} aria-label={w.close} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><X aria-hidden="true" className="size-5" /></button>
      </div>
      <p role="status" className="pr-2 text-[17px] font-medium leading-snug text-pretty">{lines[talk.line]}</p>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {last && opens && ("project" in opens
          ? <Link href={`/projects/${opens.project}`} className={more}>{w.project}</Link>
          : <button type="button" className={more} onClick={() => {
              onClose();
              worldStore.openCard(opens.card);
            }}>{w.card[opens.card]}</button>)}
        <button type="button" onClick={onNext} className={`${button} bg-[#f3b45c] text-[#231a16] hover:bg-[#ffc677]`}>
          {last ? w.done : w.next}
          {last ? <Check aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
          <kbd aria-hidden="true" className={`${key} border-black/30`}>{w.enter}</kbd>
        </button>
      </div>
    </section>
  );
}
