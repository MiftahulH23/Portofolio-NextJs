"use client";

import { useMemo } from "react";
import { MeshStandardMaterial } from "three";
import { between, mulberry32 } from "@/world/random";
import { groundHeight } from "@/world/workshop/landscape";
import { nearestOnRoad, type RoadPath } from "@/world/workshop/road";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { PALETTE } from "./materials";
import type { SliceRef } from "./slice-ref";

const RED = PALETTE.paint_red.color, CREAM = PALETTE.paint_cream.color, GREEN = PALETTE.paint_green.color, MUSTARD = PALETTE.paint_mustard.color;
const BRASS = 0xc9973a, STEEL = 0x9aa3a8, WOOD = PALETTE.wood.color, DARK_WOOD = 0x8f6238, BRICK = 0xa65a3f, GLASS = 0x8fc3d1, BLUE = 0x2f6690;

/** Just past where the ride is held, so the fence is what appears to stop it. */
const FENCE = 15;
const FACTORY = { x: -30, z: 36, turn: Math.PI / 2 };
const TOWER = { x: 66, z: 62 };

/** A point beside the road, `side` units to the left of it. */
function beside(road: RoadPath, s: number, side: number) {
  const i = Math.min(road.samples.length - 2, Math.max(0, road.samples.findIndex((p) => p.s > s) - 1));
  const a = road.samples[i], b = road.samples[i + 1], run = b.s - a.s, t = (s - a.s) / run;
  const tx = (b.pos.x - a.pos.x) / run, tz = (b.pos.z - a.pos.z) / run;
  const x = a.pos.x + tx * run * t + tz * side, z = a.pos.z + tz * run * t - tx * side;
  return { x, y: groundHeight(road, x, z), z, turn: Math.atan2(tx, tz) };
}

function gearOutline(teeth: number, radius: number): [number, number][] {
  return Array.from({ length: teeth * 4 }, (_, i) => {
    const a = ((i + 0.5) / (teeth * 4)) * Math.PI * 2, r = i % 4 < 2 ? radius : radius * 0.82;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

function factory(b: Batch, road: RoadPath) {
  b.from({ at: [FACTORY.x, groundHeight(road, FACTORY.x, FACTORY.z), FACTORY.z], turn: [0, FACTORY.turn, 0] });
  b.box(BRICK, [21.6, 1.4, 12.6], [0, 0.2, 0]).box(CREAM, [21, 5.6, 12], [0, 3.6, 0]);
  for (const x of [-10.5, -3.5, 3.5, 10.5]) b.box(GREEN, [0.5, 5.7, 12.3], [x, 3.65, 0]);
  b.box(GREEN, [21.4, 0.4, 12.4], [0, 6.4, 0]);
  // Saw-tooth roof with a glazed upright on each tooth
  for (const x of [-10.5, -3.5, 3.5]) {
    b.extrude(RED, [[0, 0], [7, 0], [0, 3.2]], 12.8, [x, 6.6, -6.4]);
    b.box(GLASS, [0.12, 2.2, 11.4], [x - 0.04, 8, 0]);
    for (let z = -5.7; z <= 5.7; z += 1.9) b.box(GREEN, [0.2, 2.5, 0.16], [x - 0.06, 8, z]);
    b.box(GREEN, [0.26, 0.22, 12.8], [x - 0.04, 9.75, 0]);
  }
  // Double doors under a striped awning
  b.box(GREEN, [5.8, 4.7, 0.3], [0, 2.9, 6]).box(WOOD, [5.2, 4.3, 0.34], [0, 2.75, 6.05]).box(DARK_WOOD, [0.1, 4.3, 0.4], [0, 2.75, 6.05]);
  for (const x of [-1.3, 1.3]) {
    b.box(RED, [2.4, 0.26, 0.42], [x, 1.2, 6.06]).box(RED, [2.4, 0.26, 0.42], [x, 4.3, 6.06]);
    b.box(RED, [3.9, 0.24, 0.4], [x, 2.75, 6.06], [0, 0, x > 0 ? 0.92 : -0.92]);
    b.cylinder(BRASS, [0.09, 0.09, 0.9], [Math.sign(x) * 0.32, 2.6, 6.42]);
  }
  for (let i = 0; i < 9; i++) b.box(i % 2 ? CREAM : RED, [0.78, 0.1, 1.9], [(i - 4) * 0.78, 5.35, 6.9], [0.42, 0, 0]);
  b.extrude(MUSTARD, gearOutline(14, 1.15), 0.24, [0, 7.35, 6.35]).cylinder(GREEN, [0.42, 0.42, 0.34], [0, 7.35, 6.5], [Math.PI / 2, 0, 0]);
  for (const x of [-7, 7]) {
    b.box(GREEN, [4, 2.9, 0.3], [x, 3.5, 6]).box(GLASS, [3.6, 2.5, 0.36], [x, 3.5, 6]);
    for (const dx of [-0.9, 0, 0.9]) b.box(CREAM, [0.1, 2.5, 0.42], [x + dx, 3.5, 6]);
    b.box(CREAM, [3.6, 0.1, 0.42], [x, 3.5, 6]).box(WOOD, [4.4, 0.2, 0.7], [x, 1.95, 6.2]);
  }
  // Chimney and the pipe that feeds it
  b.cylinder(BRICK, [0.95, 1.35, 15], [7.5, 7.5, -4], undefined, 20);
  for (const y of [9.5, 13.8]) b.cylinder(CREAM, [1.16 - (y - 9.5) * 0.03, 1.2 - (y - 9.5) * 0.03, 0.5], [7.5, y, -4], undefined, 20);
  b.cylinder(BRASS, [1.2, 1.05, 0.5], [7.5, 15.1, -4], undefined, 20);
  b.cylinder(BRASS, [0.2, 0.2, 5], [9.6, 3.4, 6.5]).cylinder(BRASS, [0.2, 0.2, 3.2], [8, 5.9, 6.5], [0, 0, Math.PI / 2]);
  for (const y of [1.6, 3.6, 5.4]) b.cylinder(STEEL, [0.32, 0.32, 0.16], [9.6, y, 6.5]);
}

function crates(b: Batch, road: RoadPath) {
  const crate = (x: number, z: number, y: number, size: number, turn: number) => {
    b.from({ at: [x, groundHeight(road, x, z) + y + size / 2, z], turn: [0, turn, 0] });
    b.box(WOOD, [size * 0.94, size * 0.94, size * 0.94], [0, 0, 0]);
    const t = size * 0.12, e = size / 2 - t / 2;
    for (const i of [-e, e]) for (const j of [-e, e]) b.box(DARK_WOOD, [size, t, t], [0, i, j]).box(DARK_WOOD, [t, size, t], [i, 0, j]).box(DARK_WOOD, [t, t, size], [i, j, 0]);
  };
  crate(-19.5, 47, 0, 1.7, 0.2);
  crate(-19.8, 44.9, 0, 1.4, -0.1);
  crate(-19.5, 46.7, 1.7, 1.2, 0.5);
  crate(19, 18, 0, 1.6, 0.4);
  crate(20.8, 18.4, 0, 1.3, 0);
  // Pipes stacked in a pyramid
  b.from({ at: [18.6, groundHeight(road, 18.6, 25), 25], turn: [0, 0.25, 0] });
  for (const [x, y] of [[-0.9, 0.42], [0, 0.42], [0.9, 0.42], [-0.45, 1.2], [0.45, 1.2], [0, 1.98]]) {
    b.cylinder(BLUE, [0.43, 0.43, 5], [x, y, 0], [Math.PI / 2, 0, 0]).cylinder(0x1f3f58, [0.33, 0.33, 5.04], [x, y, 0], [Math.PI / 2, 0, 0]);
  }
  for (const z of [-1.7, 1.7]) for (const x of [-1.45, 1.45]) b.box(DARK_WOOD, [0.18, 1.3, 0.18], [x, 0.65, z]);
}

function waterTower(b: Batch, road: RoadPath) {
  b.from({ at: [TOWER.x, groundHeight(road, TOWER.x, TOWER.z), TOWER.z], turn: [0, 0.4, 0] });
  for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) b.box(GREEN, [0.32, 8.4, 0.32], [x, 4.2, z]);
  for (const y of [2.6, 5.4]) for (const s of [-2.1, 2.1]) b.box(GREEN, [4.4, 0.2, 0.2], [0, y, s]).box(GREEN, [0.2, 0.2, 4.4], [s, y, 0]);
  for (const s of [-2.1, 2.1]) for (const d of [-1, 1]) b.box(STEEL, [5, 0.09, 0.09], [0, 4, s], [0, 0, d * 0.59]);
  b.cylinder(DARK_WOOD, [3.3, 3.3, 0.35], [0, 8.5, 0], undefined, 24).cylinder(WOOD, [2.7, 2.85, 4.4], [0, 10.8, 0], undefined, 24);
  for (const y of [9.3, 10.7, 12.1]) b.cylinder(STEEL, [2.9, 2.9, 0.16], [0, y, 0], undefined, 24);
  b.cone(RED, 3.3, 2, [0, 14, 0], 24).ball(BRASS, 0.32, [0, 15.1, 0]);
  b.cylinder(BRASS, [0.18, 0.18, 8.4], [0, 4.2, 0]);
}

function fences(b: Batch, road: RoadPath) {
  const STEP = 3;
  for (const side of [-FENCE, FENCE]) {
    let last: ReturnType<typeof beside> | null = null;
    for (let s = 0; s <= road.length; s += STEP) {
      const p = beside(road, s, side);
      b.from({ at: [p.x, p.y, p.z], turn: [0, p.turn, 0] }).box(CREAM, [0.2, 1.35, 0.2], [0, 0.55, 0]).box(RED, [0.28, 0.12, 0.28], [0, 1.27, 0]);
      if (last) {
        const dx = p.x - last.x, dy = p.y - last.y, dz = p.z - last.z, flat = Math.hypot(dx, dz);
        b.from({ at: [last.x + dx / 2, last.y + dy / 2, last.z + dz / 2], turn: [-Math.atan2(dy, flat), Math.atan2(dx, dz), 0] });
        for (const y of [0.5, 0.95]) b.box(WOOD, [0.08, 0.16, Math.hypot(flat, dy)], [0, y, 0]);
      }
      last = p;
    }
  }
  // Striped barriers close both ends of this stretch
  for (const s of [0.4, road.length - 0.4]) {
    const p = beside(road, s, 0);
    b.from({ at: [p.x, p.y, p.z], turn: [0, p.turn, 0] });
    for (let i = 0; i < 12; i++) b.box(i % 2 ? CREAM : RED, [0.9, 0.34, 0.12], [(i - 5.5) * 0.9, 0.95, 0]);
    for (const x of [-4.6, 0, 4.6]) b.box(DARK_WOOD, [0.2, 1.2, 0.2], [x, 0.6, 0]).box(DARK_WOOD, [0.24, 0.16, 1.2], [x, 0.08, 0]);
  }
}

function lamps(b: Batch, road: RoadPath) {
  for (let s = 14, i = 0; s < road.length; s += 22, i++) {
    const side = i % 2 ? 1 : -1, p = beside(road, s, side * 14.7);
    b.from({ at: [p.x, p.y, p.z], turn: [0, p.turn, 0] });
    b.cylinder(GREEN, [0.24, 0.32, 0.7], [0, 0.35, 0], undefined, 10).cylinder(GREEN, [0.08, 0.12, 5], [0, 2.8, 0], undefined, 10);
    b.box(GREEN, [1.7, 0.1, 0.1], [-side * 0.75, 5.2, 0]).cone(BRASS, 0.52, 0.42, [-side * 1.5, 5.08, 0]).ball(0xfff1c9, 0.25, [-side * 1.5, 4.8, 0]);
  }
}

function trees(b: Batch, road: RoadPath) {
  const r = mulberry32(5);
  const greens = [0x5f9150, 0x77a552, 0x4d8259, 0x93ad4e];
  for (let placed = 0, tries = 0; placed < 44 && tries < 2000; tries++) {
    const x = between(r, -60, 165), z = between(r, -55, 155);
    const away = Math.abs(nearestOnRoad(road, x, z).lateral);
    if (away < 19 || away > 62 || Math.hypot(x - FACTORY.x, z - FACTORY.z) < 18 || Math.hypot(x - TOWER.x, z - TOWER.z) < 8 || Math.hypot(x - 19, z - 22) < 8) continue;
    placed++;
    const color = greens[Math.floor(r() * greens.length)];
    b.from({ at: [x, groundHeight(road, x, z), z], turn: [0, r() * 6, 0], scale: between(r, 0.8, 1.4) });
    b.cylinder(DARK_WOOD, [0.2, 0.34, 2.4], [0, 1.1, 0], undefined, 8);
    if (r() < 0.35) b.cone(color, 1.7, 3.2, [0, 3.4, 0], 14).cone(color, 1.3, 2.7, [0, 5, 0], 14).cone(color, 0.85, 2, [0, 6.4, 0], 14);
    else b.ball(color, 1.7, [0, 3.6, 0], [1, 0.92, 1]).ball(color, 1.2, [1, 2.9, 0.4]).ball(color, 1.1, [-0.9, 3.1, -0.5]).ball(color, 1, [0.1, 4.8, 0.2]);
  }
}

export function Scenery({ slice }: { slice: SliceRef }) {
  const { road } = slice;
  const m = useMemo(() => {
    const b = new Batch();
    for (const draw of [factory, crates, waterTower, fences, lamps, trees]) draw(b, road);
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }) };
  }, [road]);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow receiveShadow />;
}
