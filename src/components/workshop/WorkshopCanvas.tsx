"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Canvas, useFrame } from "@react-three/fiber";
import { ACESFilmicToneMapping } from "three";
import { TouchControls } from "@/components/hud/TouchControls";
import { useLanguage } from "@/context/LanguageContext";
import { getRuntime } from "@/world/runtime";
import type { Tier } from "@/world/store";
import { workshopStore } from "@/world/workshop/areas";
import type { Layout } from "@/world/workshop/layout";
import type { Play, Referee } from "@/world/workshop/games/game";
import type { RideState } from "@/world/workshop/ride";
import { getAudio } from "../world/audio";
import { useKeyboardInput } from "../world/useKeyboardInput";
import { AreaSigns } from "./AreaSigns";
import { Boards } from "./Boards";
import { Bridge } from "./Bridge";
import { ContextWatch } from "./ContextWatch";
import { Evening } from "./dusk/Evening";
import { Grove, LampGlow } from "./dusk/Grove";
import { FollowCamera } from "./FollowCamera";
import { Ground } from "./Ground";
import { AssemblyLine } from "./machines/AssemblyLine";
import { WaterMill } from "./machines/WaterMill";
import { DraftingTable } from "./machines/DraftingTable";
import { LanternTower } from "./machines/LanternTower";
import { PostTower } from "./machines/PostTower";
import { ProjectMachines } from "./machines/ProjectMachines";
import { TimingCues } from "./cues/TimingCues";
import { Letters, TrailCues } from "./cues/TrailCues";
import { Lamps } from "./Lamps";
import { MainGate } from "./MainGate";
import { Scenery } from "./Scenery";
import { Water } from "./Water";
import { WorkshopBike } from "./WorkshopBike";
import { WorkshopCard } from "./WorkshopCard";
import { WorkshopHud } from "./WorkshopHud";
import { advance, createRideRef, type RideRef, ring, stopGame, teleport } from "./ride-ref";
import { Stats } from "./Stats";

declare global {
  interface Window { __workshop?: { tp(x: number, z: number, heading: number): void; state(): RideState; game(): Referee; layout(): Layout } }
}

/** Fixed limits: the default ones follow the measured rate down, and leave a slow laptop on the heavy version. */
const keepSmooth = (): [number, number] => [55, 1000];

/** Tells good tries, bad ones and the end of a game apart by ear. */
function sound(was: Play, { play, result }: Referee) {
  if (result) return getAudio().chime();
  if (!play || play.game !== was.game) return;
  const got = ({ state }: Play) => state.done + ("taken" in state ? state.taken.length : 0);
  if (got(play) > got(was)) getAudio().right();
  else if (play.state.missed > was.state.missed) getAudio().wrong();
}

/** The single per-frame tick; priority -1 runs before every renderer. */
function Ride({ ride, tier, onBell }: { ride: RideRef; tier: Tier; onBell: () => void }) {
  // The on-screen buttons write to this same input.
  const input = getRuntime(tier).input;
  const handlers = useMemo(() => ({ onBell, onEscape: () => (workshopStore.getState().card ? workshopStore.closeCard() : stopGame(ride)) }), [onBell, ride]);
  useKeyboardInput(input, handlers, true);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_E2E !== "1") return;
    window.__workshop = { tp: (x, z, heading) => teleport(ride, x, z, heading), state: () => ride.state, game: () => ride.referee, layout: () => ride.layout };
    return () => {
      delete window.__workshop;
    };
  }, [ride]);
  useFrame((_, dt) => {
    const { play } = ride.referee;
    advance(ride, input, dt);
    if (play) sound(play, ride.referee);
  }, -1);
  return null;
}

export default function WorkshopCanvas({ onBell, onLost }: { onBell: () => void; onLost: () => void }) {
  const { ui } = useLanguage();
  const [ride] = useState<RideRef>(createRideRef);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [tier, setTier] = useState<Tier>(touch ? "low" : "high");
  const [lowDpr, setLowDpr] = useState(2);
  const [stats, setStats] = useState(() => (new URLSearchParams(window.location.search).has("stats") ? "…" : null));
  const bell = useCallback(() => {
    // During a game the answer to a try is heard instead.
    if (ring(ride) !== "try" || !["lanterns", "assembly", "sorting"].includes(ride.referee.play!.game.key)) onBell();
  }, [onBell, ride]);
  // Visited areas are kept when leaving the page; an open card is not.
  useEffect(() => () => workshopStore.closeCard(), []);
  return (
    <>
      <Canvas
        role="img"
        aria-label={ui.world.workshop.title}
        style={{ position: "fixed", inset: 0 }}
        shadows
        dpr={tier === "high" ? [1, 2] : Math.min(window.devicePixelRatio, lowDpr)}
        gl={{ antialias: true, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
        camera={{ fov: 62, near: 0.1, far: 1000, position: [112, 3, -81] }}
      >
        <ContextWatch onLost={onLost} />
        <PerformanceMonitor
          bounds={keepSmooth}
          onDecline={() => {
            // First the light version, then fewer pixels, a step at a time.
            const [most, least] = touch ? [1.25, 1] : [0.85, 0.65];
            setLowDpr((now) => (now > most ? most : tier === "low" ? Math.max(least, now - 0.1) : now));
            setTier("low");
          }}
        />
        <Ride ride={ride} tier={tier} onBell={bell} />
        <Evening ride={ride} tier={tier} />
        <Ground ride={ride} tier={tier} />
        <Water />
        <Bridge ride={ride} tier={tier} />
        <Scenery ride={ride} tier={tier} />
        <AreaSigns ride={ride} />
        <Boards ride={ride} />
        <MainGate ride={ride} />
        <LanternTower ride={ride} />
        <AssemblyLine ride={ride} />
        <ProjectMachines ride={ride} />
        <DraftingTable ride={ride} />
        <PostTower ride={ride} />
        <WaterMill ride={ride} />
        <Grove ride={ride} tier={tier} />
        <LampGlow ride={ride} />
        <Lamps ride={ride} tier={tier} />
        <TimingCues ride={ride} />
        <TrailCues ride={ride} />
        <Letters ride={ride} />
        <WorkshopBike ride={ride} tier={tier} />
        <FollowCamera ride={ride} />
        {tier === "high" && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1} luminanceSmoothing={0.3} />
            <Vignette offset={0.28} darkness={0.5} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        )}
        {stats !== null && <Stats tier={tier} onReport={setStats} />}
      </Canvas>
      <WorkshopHud ride={ride} />
      <WorkshopCard />
      <TouchControls onBell={bell} />
      {stats !== null && <output className="fixed left-3 top-16 z-30 rounded-md bg-[#2b2320]/85 px-3 py-1.5 font-mono text-xs text-[#fff5e0]">{stats}</output>}
    </>
  );
}
