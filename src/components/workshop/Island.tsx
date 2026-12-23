"use client";

import { type ComponentType, useCallback, useEffect, useState } from "react";
import { ContextLost } from "@/components/hud/ContextLost";
import { WorldErrorBoundary } from "@/components/hud/WorldErrorBoundary";
import { getAudio } from "@/components/world/audio";
import { Opening, type Phase } from "./Opening";
import { reloadPage } from "./reload";

type CanvasProps = { onBell(): void; onLost(): void; onReady(): void; onFail(): void };

const load = () => import("./WorkshopCanvas");
const bell = () => getAudio().bell();

/** The opening screen, and the island once the visitor starts; the opening stays until the first picture is there. */
export function Island() {
  const [phase, setPhase] = useState<Phase | "running">("intro");
  const [lost, setLost] = useState(false);
  // The bundler remembers a failed download, so only a fresh page can fetch it again.
  const [needsReload, setNeedsReload] = useState(false);
  const [Scene, setScene] = useState<ComponentType<CanvasProps> | null>(null);
  const onLost = useCallback(() => setLost(true), []), onReady = useCallback(() => setPhase("running"), []), onFail = useCallback(() => setPhase("failed"), []);

  // With a mouse, most likely on a good connection, the code comes while the visitor reads.
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches || typeof window.requestIdleCallback !== "function") return;
    const id = window.requestIdleCallback(() => void load().catch(() => {}));
    return () => window.cancelIdleCallback(id);
  }, []);

  async function start() {
    if (needsReload) return reloadPage();
    getAudio().unlock();
    setLost(false);
    setPhase("loading");
    try {
      const { default: Loaded } = await load();
      setScene(() => Loaded);
    } catch (error) {
      console.error("[island] failed to load", error);
      setNeedsReload(true);
      setPhase("failed");
    }
  }

  return (
    <>
      {Scene && (phase === "loading" || phase === "running") && (
        <WorldErrorBoundary onError={onFail}>
          <div inert={lost}>
            <Scene onBell={bell} onLost={onLost} onReady={onReady} onFail={onFail} />
          </div>
        </WorldErrorBoundary>
      )}
      {phase !== "running" && <Opening phase={phase} onStart={start} />}
      {phase === "running" && lost && <ContextLost />}
    </>
  );
}
