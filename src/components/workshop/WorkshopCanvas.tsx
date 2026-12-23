"use client";

import { worldStore } from "@/world/store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Canvas, useFrame } from "@react-three/fiber";
import { TouchControls } from "@/components/hud/TouchControls";
import { useLanguage } from "@/context/LanguageContext";
import { bikeInput } from "@/world/input";
import type { Tier } from "@/world/store";
import type { Layout } from "@/world/workshop/layout";
import { atStart } from "@/world/workshop/race/course";
import { LEVEL_KEYS } from "@/world/workshop/race/settings";
import { LANTERNS } from "@/world/workshop/lanterns";
import type { Courier } from "@/world/workshop/courier/courier";
import type { Race } from "@/world/workshop/race/race";
import type { RideState } from "@/world/workshop/ride";
import { getAudio } from "../world/audio";
import { useKeyboardInput } from "../world/useKeyboardInput";
import { AreaSigns } from "./AreaSigns";
import { Boards } from "./Boards";
import { Bridge } from "./Bridge";
import { ContextWatch } from "./ContextWatch";
import { Evening } from "./dusk/Evening";
import { Grove, LampGlow } from "./dusk/Grove";
import { Fruit } from "./dusk/OilPalms";
import { Parcels } from "./courier/Parcels";
import { FollowCamera } from "./FollowCamera";
import { Ground } from "./Ground";
import { AssemblyLine } from "./machines/AssemblyLine";
import { WaterMill } from "./machines/WaterMill";
import { DraftingTable } from "./machines/DraftingTable";
import { LanternTower } from "./machines/LanternTower";
import { Pavilion } from "./machines/Pavilion";
import { PostTower } from "./machines/PostTower";
import { ProjectMachines } from "./machines/ProjectMachines";
import { Arches } from "./race/Arches";
import { Ramps } from "./race/Ramps";
import { Pointer, Rival, Rush } from "./race/Rival";
import { Rivals } from "./race/Rivals";
import { isPlayKey } from "./play-key";
import { rendererFor } from "./renderer";
import { SprintButton } from "./SprintButton";
import { IslandMenu } from "./IslandMenu";
import { Lamps } from "./Lamps";
import { MainGate } from "./MainGate";
import { Scenery } from "./Scenery";
import { Robots } from "./traffic/Robots";
import { Trains } from "./traffic/Trains";
import { Vehicles } from "./traffic/Vehicles";
import { Fields } from "./village/Fields";
import { Marks } from "./village/Marks";
import { Village } from "./village/Village";
import { Villagers } from "./village/Villagers";
import { Water } from "./Water";
import { WorkshopBike } from "./WorkshopBike";
import { WorkshopCard } from "./WorkshopCard";
import { WorkshopHud } from "./WorkshopHud";
import { advance, beginCourier, beginRace, chooseLevel, createRideRef, endCourier, endFlow, endRace, endTalk, mount, play, type RideRef, ring, teleport, visitor } from "./ride-ref";
import { Stats } from "./Stats";
import { useReading } from "./use-reading";

const onFoot = (ride: RideRef) => ride.walk !== null, inTalk = (ride: RideRef) => ride.talk !== null;

declare global {
  interface Window { __workshop?: { tp(x: number, z: number, heading: number): void; state(): RideState; walk(): RideRef["walk"]; race(): Race | null; courier(): Courier | null; flow(): RideRef["flow"]; fete(): number; rivals(): RideRef["rivals"]; layout(): Layout; trains(): RideRef["cars"]; robots(): RideRef["robots"]; villagers(): RideRef["villagers"]; talk(): RideRef["talk"] } }
}

/** Fixed limits: the default ones follow the measured rate down, and leave a slow laptop on the heavy version. */
const keepSmooth = (): [number, number] => [55, 1000];

interface Heard { lit: number; race: Race | null; courier: Courier | null; air: number }
const LAST = 5;
/** A delivery by ear: each parcel, the last seconds, and the end. */
function post(before: Courier, now: Courier) {
  const audio = getAudio(), handed = (c: Courier) => c.done.filter(Boolean).length;
  if (before.phase === "over") return;
  if (now.phase === "over") return now.won ? audio.chime() : audio.bump();
  if (handed(now) > handed(before)) audio.pass();
  else if (now.left < LAST && Math.ceil(now.left) !== Math.ceil(before.left)) audio.count();
}

/** The race by ear: the countdown, each arch, landing after a jump, and the end. */
function sound(was: Heard, { race, state, courier, lanterns, rang }: RideRef) {
  const audio = getAudio(), before = was.race;
  if (rang === "train") audio.tram();
  else if (rang) audio.horn();
  if (was.air > 0 && state.air === 0) audio.bump();
  if (was.courier && courier) post(was.courier, courier);
  if (lanterns.filter(Boolean).length > was.lit) audio.chime();
  if (race?.phase === "countdown" && (before?.phase !== "countdown" || Math.ceil(before.left) !== Math.ceil(race.left))) return audio.count();
  if (before?.phase === "countdown" && race?.phase === "running") return audio.go();
  if (before?.phase !== "running") return;
  if (race?.phase === "over") audio.chime();
  else if (race?.phase === "running" && race.next > before.next) audio.pass();
}

/** The single per-frame tick; priority -1 runs before every renderer. */
function Ride({ ride, onBell, onReady }: { ride: RideRef; onBell(): void; onReady(): void }) {
  // The on-screen buttons write to this same input.
  const input = bikeInput;
  const handlers = useMemo(() => ({ onBell, onMount: () => void mount(ride), onEscape: () => (worldStore.getState().card ? worldStore.closeCard() : (endTalk(ride), endRace(ride), endCourier(ride), endFlow(ride))) }), [onBell, ride]);
  useKeyboardInput(input, handlers, true);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_E2E !== "1") return;
    window.__workshop = { tp: (x, z, heading) => teleport(ride, x, z, heading), state: () => ride.state, walk: () => ride.walk, race: () => ride.race, courier: () => ride.courier, flow: () => ride.flow, fete: () => ride.fete, rivals: () => ride.rivals, layout: () => ride.layout, trains: () => ride.cars, robots: () => ride.robots, villagers: () => ride.villagers, talk: () => ride.talk };
    return () => {
      delete window.__workshop;
    };
  }, [ride]);
  useEffect(() => {
    // Enter starts the game on offer; R starts a race or a delivery over, from anywhere; at the start line 1, 2 and 3 choose the level.
    const down = (e: KeyboardEvent) => {
      if (isPlayKey(e) && play(ride)) return e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const level = LEVEL_KEYS[["Digit1", "Digit2", "Digit3"].indexOf(e.code)];
      if (e.code === "KeyR" && ride.race) beginRace(ride);
      else if (e.code === "KeyR" && ride.courier) beginCourier(ride, true);
      else if (level && !ride.race && atStart(visitor(ride).x, visitor(ride).z)) chooseLevel(ride, level);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [ride]);
  const was = useRef<Heard>({ lit: LANTERNS.length, race: null, courier: null, air: 0 });
  const seen = useRef(false);
  useFrame((_, dt) => {
    if (!seen.current) {
      seen.current = true;
      // After this frame has been drawn.
      requestAnimationFrame(onReady);
    }
    advance(ride, input, dt);
    sound(was.current, ride);
    was.current = { lit: ride.lanterns.filter(Boolean).length, race: ride.race, courier: ride.courier, air: ride.state.air };
  }, -1);
  return null;
}

export default function WorkshopCanvas({ onBell, onLost, onReady, onFail }: { onBell(): void; onLost(): void; onReady(): void; onFail(): void }) {
  const { ui } = useLanguage();
  const [ride] = useState<RideRef>(createRideRef);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [tier, setTier] = useState<Tier>(touch ? "low" : "high");
  const [lowDpr, setLowDpr] = useState(2);
  const [stats, setStats] = useState(() => (new URLSearchParams(window.location.search).has("stats") ? "…" : null));
  const [gl] = useState(() => rendererFor(onFail));
  const afoot = useReading(ride, onFoot), talking = useReading(ride, inTalk);
  const bell = useCallback(() => {
    ring(ride);
    // On foot it is a wave of the hand.
    if (!ride.walk) onBell();
  }, [onBell, ride]);
  // Visited areas are kept when leaving the page; an open card is not.
  useEffect(() => () => worldStore.closeCard(), []);
  return (
    <>
      <Canvas
        role="img"
        aria-label={ui.world.workshop.title}
        style={{ position: "fixed", inset: 0 }}
        shadows
        dpr={tier === "high" ? [1, 2] : Math.min(window.devicePixelRatio, lowDpr)}
        gl={gl}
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
        <Ride ride={ride} onBell={bell} onReady={onReady} />
        <Evening ride={ride} tier={tier} />
        <Ground ride={ride} tier={tier} />
        <Water />
        <Bridge ride={ride} tier={tier} />
        <Scenery ride={ride} tier={tier} />
        <Village ride={ride} tier={tier} />
        <Fields tier={tier} />
        <Fruit ride={ride} tier={tier} />
        <AreaSigns ride={ride} />
        <Boards ride={ride} />
        <MainGate ride={ride} />
        <LanternTower ride={ride} />
        <AssemblyLine ride={ride} />
        <ProjectMachines ride={ride} />
        <DraftingTable ride={ride} />
        <PostTower ride={ride} />
        <WaterMill ride={ride} />
        <Pavilion ride={ride} />
        <Grove ride={ride} tier={tier} />
        <LampGlow ride={ride} />
        <Lamps ride={ride} tier={tier} />
        <Arches ride={ride} tier={tier} />
        <Ramps ride={ride} />
        <Trains ride={ride} tier={tier} />
        <Vehicles ride={ride} tier={tier} />
        <Robots ride={ride} tier={tier} />
        <Villagers ride={ride} tier={tier} />
        <Marks ride={ride} />
        <Rivals ride={ride} tier={tier} />
        <Rival ride={ride} />
        <Pointer ride={ride} />
        <Rush ride={ride} />
        <Parcels ride={ride} />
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
      <IslandMenu />
      <WorkshopCard />
      {!talking && <SprintButton />}
      <TouchControls onBell={bell} afoot={afoot} />
      {stats !== null && <output className="fixed left-3 top-16 z-30 rounded-md bg-[#2b2320]/85 px-3 py-1.5 font-mono text-xs text-[#fff5e0]">{stats}</output>}
    </>
  );
}
