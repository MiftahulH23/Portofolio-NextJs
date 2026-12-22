"use client";

import { useEffect, useMemo, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { ACESFilmicToneMapping } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { getRuntime } from "@/world/runtime";
import type { Tier } from "@/world/store";
import { createSlice, type SliceState } from "@/world/workshop/slice";
import { useKeyboardInput } from "../world/useKeyboardInput";
import { Daylight } from "./Daylight";
import { FollowCamera } from "./FollowCamera";
import { Ground } from "./Ground";
import { MainGate } from "./MainGate";
import { Scenery } from "./Scenery";
import { WorkshopBike } from "./WorkshopBike";
import { advance, type SliceRef, teleport } from "./slice-ref";
import { Stats } from "./Stats";

declare global {
  interface Window { __workshop?: { tp(x: number, z: number, heading: number): void; state(): SliceState } }
}

/** The single per-frame tick; priority -1 runs before every renderer. */
function Ride({ slice, onBell }: { slice: SliceRef; onBell: () => void }) {
  // The on-screen buttons write to this same input.
  const input = getRuntime().input;
  const handlers = useMemo(() => ({ onBell, onEscape() {} }), [onBell]);
  useKeyboardInput(input, handlers, true);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_E2E !== "1") return;
    window.__workshop = { tp: (x, z, heading) => teleport(slice, x, z, heading), state: () => slice.state };
    return () => {
      delete window.__workshop;
    };
  }, [slice]);
  useFrame((_, dt) => advance(slice, input, dt), -1);
  return null;
}

export default function WorkshopCanvas({ onBell, onLost }: { onBell: () => void; onLost: () => void }) {
  const { ui } = useLanguage();
  const [slice] = useState<SliceRef>(createSlice);
  const [tier, setTier] = useState<Tier>(() => (window.matchMedia("(pointer: coarse)").matches ? "low" : "high"));
  const [lowDpr, setLowDpr] = useState(2);
  const [stats, setStats] = useState(() => (new URLSearchParams(window.location.search).has("stats") ? "…" : null));
  return (
    <>
      <Canvas
        role="img"
        aria-label={ui.world.workshop.title}
        style={{ position: "fixed", inset: 0 }}
        shadows
        dpr={tier === "high" ? [1, 2] : [1, lowDpr]}
        gl={{ antialias: true, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
        camera={{ fov: 62, near: 0.1, far: 1000, position: [0, 3, -7] }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onLost();
          })
        }
      >
        <PerformanceMonitor
          onDecline={() => {
            setLowDpr(1.25);
            setTier("low");
          }}
        />
        <Ride slice={slice} onBell={onBell} />
        <Daylight slice={slice} tier={tier} />
        <Ground slice={slice} />
        <Scenery slice={slice} />
        <MainGate slice={slice} />
        <WorkshopBike slice={slice} tier={tier} />
        <FollowCamera slice={slice} />
        {stats !== null && <Stats tier={tier} onReport={setStats} />}
      </Canvas>
      {stats !== null && <output className="fixed left-3 top-3 z-30 rounded-md bg-[#2b2320]/85 px-3 py-1.5 font-mono text-xs text-[#fff5e0]">{stats}</output>}
    </>
  );
}
