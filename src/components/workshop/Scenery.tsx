"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type BufferGeometry, type Group, type Material } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { groundHeight, WATER_LEVEL } from "@/world/workshop/island";
import { FENCE_OFFSET, FENCE_POST, type Fence, type Thing } from "@/world/workshop/layout";
import type { RoadNet } from "@/world/workshop/net";
import { pointAt } from "@/world/workshop/road";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { surface } from "./materials";
import type { RideRef } from "./ride-ref";
import { CREAM, DRAW, isPlant, RED, sails, SAILS_AT, WOOD } from "./shapes";

/** The island is drawn in squares this wide, so what is out of view costs nothing. */
const REGION = 72;
/** Regions whose edge is further off than this are drawn in their simple version. */
const NEAR = 32, NEAR_LOW = 3;
const SIDES = [6, 8, Infinity];

function fence(b: Batch, net: RoadNet, { road, from, to, side }: Fence) {
  let last: { x: number; y: number; z: number } | null = null;
  for (let s = from; s <= to + 0.01; s += FENCE_POST) {
    const { pos, tan } = pointAt(net[road], s), x = pos.x + tan.z * side * FENCE_OFFSET, z = pos.z - tan.x * side * FENCE_OFFSET, y = groundHeight(net, x, z);
    b.from({ at: [x, y, z], turn: [0, Math.atan2(tan.x, tan.z), 0] }).box(CREAM, [0.2, 1.6, 0.2], [0, 0.45, 0]).box(RED, [0.28, 0.12, 0.28], [0, 1.27, 0]);
    if (last) {
      const dx = x - last.x, dy = y - last.y, dz = z - last.z, flat = Math.hypot(dx, dz);
      b.from({ at: [last.x + dx / 2, last.y + dy / 2, last.z + dz / 2], turn: [-Math.atan2(dy, flat), Math.atan2(dx, dz), 0] });
      for (const up of [0.5, 0.95]) b.box(WOOD, [0.08, 0.16, Math.hypot(flat, dy)], [0, up, 0]);
    }
    last = { x, y, z };
  }
}

const baseOf = (net: RoadNet, t: Thing) => (t.kind === "pier" ? WATER_LEVEL : groundHeight(net, t.x, t.z));

interface Region { key: string; x: number; z: number; geometry: BufferGeometry }

/** `detail` 2 draws everything, 1 is for slower devices, 0 is for what is far away. */
function regions({ net, layout }: RideRef, detail: 0 | 1 | 2): Region[] {
  const cells = new Map<string, Batch>();
  const at = (x: number, z: number) => {
    const key = `${Math.floor(x / REGION)},${Math.floor(z / REGION)}`;
    let b = cells.get(key);
    if (!b) cells.set(key, (b = new Batch(SIDES[detail])));
    return b;
  };
  layout.things.forEach((t, i) => {
    // Lamps draws the lamps, Village the houses on posts.
    if (t.kind === "lamp" || t.stilts || isPlant(t.kind)) return;
    if (t.kind === "flowers" && (detail === 0 || (detail === 1 && i % 2))) return;
    DRAW[t.kind](at(t.x, t.z).from({ at: [t.x, baseOf(net, t), t.z], turn: [0, t.turn, 0], scale: t.scale }), t.tint, detail === 2);
  });
  for (const f of layout.fences) {
    const { pos } = pointAt(net[f.road], f.from);
    fence(at(pos.x, pos.z), net, f);
  }
  return [...cells].map(([key, b]) => {
    const [i, j] = key.split(",").map(Number);
    return { key, x: (i + 0.5) * REGION, z: (j + 0.5) * REGION, geometry: b.build() };
  });
}

function Windmills({ ride, material }: { ride: RideRef; material: Material }) {
  const still = usePrefersReducedMotion();
  const mills = ride.layout.things.filter((t) => t.kind === "windmill");
  const wheels = useRef<(Group | null)[]>([]);
  const geometry = useMemo(() => {
    const b = new Batch();
    sails(b);
    return b.build();
  }, []);
  useDisposeOnChange(useMemo(() => [geometry], [geometry]));
  useFrame((_, dt) => {
    if (!still) for (const w of wheels.current) if (w) w.rotation.z -= Math.min(dt, 0.1) * 0.7;
  });
  return mills.map((t, i) => (
    <group key={i} position={[t.x, groundHeight(ride.net, t.x, t.z), t.z]} rotation-y={t.turn} scale={t.scale}>
      <group ref={(g) => void (wheels.current[i] = g)} position={[0, SAILS_AT.y, SAILS_AT.z]}>
        <mesh geometry={geometry} material={material} castShadow />
      </group>
    </group>
  ));
}

export function Scenery({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const high = tier === "high";
  const near = useMemo(() => regions(ride, high ? 2 : 1), [ride, high]);
  const far = useMemo(() => regions(ride, 0), [ride]);
  const material = useMemo(() => surface(tier, 0.62, { vertexColors: true }), [tier]);
  useDisposeOnChange(useMemo(() => near.map((r) => r.geometry), [near]));
  useDisposeOnChange(useMemo(() => far.map((r) => r.geometry), [far]));
  useDisposeOnChange(useMemo(() => [material], [material]));
  const nearby = useRef<Group>(null), distant = useRef<Group>(null);
  useFrame(({ camera }) => {
    const reach = high ? NEAR : NEAR_LOW;
    // Measured to the region's edge, so nothing this near is ever the simple version.
    const gap = (d: number) => Math.max(0, Math.abs(d) - REGION / 2), close = (r: Region) => Math.hypot(gap(r.x - camera.position.x), gap(r.z - camera.position.z)) < reach;
    nearby.current?.children.forEach((m, i) => (m.visible = close(near[i])));
    distant.current?.children.forEach((m, i) => (m.visible = !close(far[i])));
  });
  return (
    <>
      <group ref={nearby}>
        {near.map((r) => (
          <mesh key={r.key} geometry={r.geometry} material={material} castShadow receiveShadow />
        ))}
      </group>
      <group ref={distant}>
        {far.map((r) => (
          <mesh key={r.key} geometry={r.geometry} material={material} />
        ))}
      </group>
      <Windmills ride={ride} material={material} />
    </>
  );
}
