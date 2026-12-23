"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { stateOf } from "@/world/workshop/games/game";
import { assemblyLine, boxAt, type Line, STATION } from "@/world/workshop/machines";
import { canvasFonts, useFontsReady } from "../../world/fonts";
import { fit } from "../../world/painters/draw";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake } from "../instances";
import { Machine } from "../Machine";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { Petals } from "./Petals";
import { signSheet } from "./signs";

/** Heights the model is drawn to: the top of the rollers, and the press at the top of its stroke. */
export const BELT = 1.15;
const PRESS = 2.7, AXLE = 1.05, ROLLERS = 2, SPEED = 0.9;
const GREEN = 0x2f7d5b, CREAM = 0xefe3c8, BRASS = 0xdca63a, PATINA = 0x5f9f8c;
const TIERS = [0xc4482f, 0xe0a92e, 0x2f6fa3, 0x2f7d5b, 0xf1e6cf, 0x8a4b7d];

const at = (x: number, y = 0, z = 0) => new Matrix4().makeTranslation(x, y, z);

/** The boxes on the belt: a tray, a tier for each station they have passed, and a brass bud once finished. */
function boxes(line: Line) {
  const n = line.stations.length, count = Math.max(2, Math.round(line.length / 3.6)), high = Math.min(0.48, 1.3 / n);
  const wide = (i: number) => 1.3 - (i * 0.75) / Math.max(3, n);
  const layers = Array.from({ length: n + 2 }, (_, k) => {
    const b = new Batch();
    if (k === 0) b.box(BRASS, [1.5, 0.1, 1.4], [0, 0.05, 0]);
    else if (k <= n) {
      const w = wide(k - 1);
      b.box(TIERS[(k - 1) % TIERS.length], [w, high, w], [0, high / 2, 0]).box(BRASS, [w + 0.07, 0.07, w + 0.07], [0, high - 0.035, 0]).box(CREAM, [0.16, high - 0.07, w + 0.05], [0, high / 2 - 0.035, 0]);
    } else b.ball(BRASS, 0.17, [0, 0.15, 0], [1, 1.25, 1], 1).cone(BRASS, 0.07, 0.2, [0, 0.42, 0], 8);
    return b.build();
  });
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  const meshes = layers.map((g) => {
    const mesh = new InstancedMesh(g, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  });
  const m = new Matrix4(), size = new Vector3();
  /** Moves every box; returns how far each station's press has to come down, 0 … 1. */
  const put = (phase: number) => {
    const press = line.stations.map(() => 0);
    for (let i = 0; i < count; i++) {
      const p = (phase + i / count) % 1, { x, tiers } = boxAt(line, p), whole = Math.min(1, p * 24, (1 - p) * 24);
      line.stations.forEach((s, k) => (press[k] = Math.max(press[k], 1 - Math.abs(x - s.x) / 0.8)));
      let y = BELT;
      for (let k = 0; k < n + 2; k++) {
        const there = k === 0 || k <= tiers || (k > n && tiers === n);
        // A new tier swells into place as the press lifts off it.
        const since = k === 0 ? 1 : (x - line.stations[Math.min(k, n) - 1].x) * 3;
        meshes[k].setMatrixAt(i, m.makeTranslation(x, y, 0).scale(size.setScalar(there ? whole * Math.min(1, Math.max(0.01, since)) : 0)));
        y += (k === 0 ? 0.1 : high) * whole;
      }
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    return press.map((v) => Math.max(0, v) ** 0.7);
  };
  const show = (on: boolean) => meshes.forEach((mesh) => (mesh.visible = on));
  return { meshes, put, show, high: (tiers: number) => BELT + 0.1 + tiers * high, all: [...layers, material, ...meshes] };
}

function Detailed({ ride, line }: { ride: RideRef; line: Line }) {
  const still = usePrefersReducedMotion(), fontsReady = useFontsReady(), model = useModel("/models/assembly.glb");
  const m = useMemo(() => {
    const { length, scale, stations } = line, metres = Math.round(length), stretch = length / metres;
    const houses = bake(model, "station", stations.length), arms = bake(model, "station_arm", stations.length);
    const belt = bake(model, "belt", metres), rollers = bake(model, "roller", metres * ROLLERS);
    const wide = new Vector3(scale, 1, 1);
    stations.forEach((s, i) => houses.put(i, at(s.x).scale(wide)));
    for (let i = 0; i < metres; i++) belt.put(i, at((i + 0.5) * stretch - length / 2).scale(new Vector3(stretch, 1, 1)));
    for (const mesh of rollers.meshes) mesh.castShadow = false;
    const load = boxes(line);
    const run = (metre: number) => {
      const spin = new Matrix4().makeRotationZ(-metre / 0.1);
      for (let i = 0; i < metres * ROLLERS; i++) rollers.put(i, at(((i + 0.5) * stretch) / ROLLERS - length / 2, AXLE).multiply(spin));
      load.put(metre / length).forEach((down, i) => arms.put(i, at(stations[i].x, -down * (PRESS - load.high(i + 1))).scale(new Vector3(scale, 1, scale))));
    };
    /** During a game: the player's own box is on the belt, and the press that fitted something comes down. */
    const strike = (station: number, down: number) => stations.forEach((s, i) => arms.put(i, at(s.x, i === station ? -down * (PRESS - load.high(stations.length) + 0.1) : 0).scale(new Vector3(scale, 1, scale))));
    const parts = [houses, arms, belt, rollers];
    return { meshes: parts.flatMap((c) => c.meshes), all: [...parts.flatMap((c) => c.all), ...load.all], load, run, strike };
  }, [model, line]);
  useDisposeOnChange(m.all);
  const text = useMemo(() => {
    if (!fontsReady) return null;
    const { display, mono } = canvasFonts();
    return signSheet(line.stations.map((s) => ({
      w: 4.3 * line.scale, h: 1.26, at: at(s.x, 3.72, 1.872),
      paint(g, w, h) {
        g.fillStyle = "#1f5c43";
        g.fillRect(0, 0, w, h);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#fff5e0";
        fit(g, s.title, w - 60, 92, 800, display);
        g.fillText(s.title, w / 2, h * 0.3);
        fit(g, s.org, w - 60, 56, 600, display);
        g.fillText(s.org, w / 2, h * 0.61);
        g.fillStyle = "#f6cf6b";
        fit(g, s.years, w - 60, 44, 700, mono);
        g.fillText(s.years, w / 2, h * 0.84);
      },
    })));
  }, [fontsReady, line]);
  useDisposeOnChange(text?.all ?? null);
  const petals = useMemo(() => line.stations.map((s): [number, number, number] => [s.x, 5.4, 2.2]), [line]);
  const gone = useRef(line.length * 0.13);
  useEffect(() => m.run(gone.current), [m]);
  useFrame((_, dt) => {
    const life = ride.life.experience, game = stateOf(ride.referee, "assembly");
    m.load.show(!game);
    if (game) return m.strike((game.done - 1) % line.stations.length, ride.referee.play!.hit);
    if (still || !life) return;
    gone.current = (gone.current + Math.min(dt, 0.1) * life * SPEED * (ride.show.experience ? 3.5 : 1)) % line.length;
    m.run(gone.current);
  });
  return (
    <>
      {[...m.meshes, ...m.load.meshes].map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      {text && <mesh geometry={text.geometry} material={text.material} />}
      {!still && <Petals ride={ride} area="experience" from={petals} />}
    </>
  );
}

/** The belt and its roofs, for far away and while loading. */
function Simple({ line }: { line: Line }) {
  const m = useMemo(() => {
    const b = new Batch(), w = STATION.width * line.scale;
    b.box(CREAM, [line.length, 0.5, 4.4], [0, -0.05, 0]).box(GREEN, [line.length, 0.35, 1.7], [0, 0.97, 0]);
    for (const { x } of line.stations) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(CREAM, [0.27, 4.4, 0.27], [x + sx * w * 0.38, 2.3, sz * 1.45]);
      b.box(GREEN, [w * 0.8, 1.4, 0.3], [x, 3.72, 1.7]);
      b.from({ at: [x - w * 0.48, 4.64, 0], turn: [0, Math.PI / 2, 0] }).extrude(PATINA, [[-2.15, 0], [2.15, 0], [0.7, 1], [0, 2.1], [-0.7, 1]], w * 0.96, [0, 0, 0]).from({});
      for (const sx of [-1, 1]) b.box(BRASS, [0.12, 1.3, 0.5], [x + sx * w * 0.48, 7, 0]);
    }
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, [line]);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow />;
}

export function AssemblyLine({ ride }: { ride: RideRef }) {
  const { content } = useLanguage();
  const line = useMemo(() => assemblyLine(content.experience), [content.experience]);
  return (
    <Machine ride={ride} area="experience" standIn={<Simple line={line} />}>
      <Detailed ride={ride} line={line} />
    </Machine>
  );
}
