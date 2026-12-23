"use client";

import { type ComponentType, useCallback, useState } from "react";
import { getAudio } from "@/components/world/audio";
import { ContextLost } from "@/components/hud/ContextLost";
import { WorldErrorBoundary } from "@/components/hud/WorldErrorBoundary";
import { useLanguage } from "@/context/LanguageContext";
import { useWebGLSupport } from "@/hooks/useWebGLSupport";
import { reloadPage } from "./reload";

type CanvasProps = { onBell: () => void; onLost: () => void };
type Phase = "intro" | "loading" | "running" | "failed";

const bell = () => getAudio().bell();

export function WorkshopPreview() {
  const { ui } = useLanguage();
  const w = ui.world.workshop;
  const webgl = useWebGLSupport();
  const [phase, setPhase] = useState<Phase>("intro");
  const [lost, setLost] = useState(false);
  const onLost = useCallback(() => setLost(true), []);
  // The bundler remembers a failed download, so only a fresh page can fetch it again.
  const [needsReload, setNeedsReload] = useState(false);
  const [Scene, setScene] = useState<ComponentType<CanvasProps> | null>(null);

  async function start() {
    if (needsReload) return reloadPage();
    getAudio().unlock();
    setLost(false);
    setPhase("loading");
    try {
      const { default: Loaded } = await import("./WorkshopCanvas");
      setScene(() => Loaded);
      setPhase("running");
    } catch (error) {
      console.error("[workshop] scene failed to load", error);
      setNeedsReload(true);
      setPhase("failed");
    }
  }

  if (phase === "running" && Scene) {
    return (
      <>
        <WorldErrorBoundary onError={() => setPhase("failed")}>
          <Scene onBell={bell} onLost={onLost} />
        </WorldErrorBoundary>
        {lost && <ContextLost />}
      </>
    );
  }

  const keys = [...ui.world.intro.controls.filter((c) => !c.keys.includes("Esc")), { keys: ["Enter"], label: w.playKey }];
  return (
    <section className="grid min-h-dvh place-items-center bg-[linear-gradient(#1b2a44,#4a3350_38%,#a3553f_72%,#d98a4a)] px-5 py-10 text-[#fff1dc]">
      <div className="flex w-full max-w-[560px] flex-col items-start gap-6">
        <h1 className="text-[clamp(44px,9vw,84px)] font-extrabold leading-[.92] tracking-[-0.035em] text-balance">{w.title}</h1>
        {!webgl && <p className="text-lg">{w.noWebgl}</p>}
        {webgl && phase === "failed" && <p role="alert" className="text-lg">{w.failed}</p>}
        {webgl && (
          <>
            <button
              type="button"
              onClick={start}
              disabled={phase === "loading"}
              className="min-h-[52px] rounded-full bg-[#f3b45c] px-8 text-lg font-bold text-[#231a16] hover:bg-[#ffc677] focus-visible:outline-[#fff1dc] disabled:opacity-70"
            >
              {phase === "loading" ? w.loading : phase === "failed" ? w.retry : w.start}
            </button>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm [@media(pointer:coarse)]:hidden">
              {keys.map((c) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  {c.keys.map((k) => (
                    <kbd key={k} className="rounded-md border border-white/25 bg-[#1d191d]/70 px-2 py-0.5 font-mono text-xs">{k}</kbd>
                  ))}
                  {c.label}
                </li>
              ))}
            </ul>
            <p className="text-sm">{w.look}</p>
          </>
        )}
      </div>
    </section>
  );
}
