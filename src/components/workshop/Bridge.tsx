"use client";

import { useMemo } from "react";
import type { Tier } from "@/world/store";
import { overWater, ROAD_WIDTH_HALF, WATER_LEVEL } from "@/world/workshop/island";
import type { RoadNet } from "@/world/workshop/net";
import { pointAt } from "@/world/workshop/road";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { surface } from "./materials";
import { tiles } from "./tiles";
import { BRASS, CREAM, DARK_WOOD, GREEN, RED, STEEL } from "./shapes";
import type { RideRef } from "./ride-ref";

const PLANK = 0.62, POST = 3.1, SPANS = 3, RISE = 7;
const PLANKS = [0xc08c50, 0xb58148, 0xc99a5e, 0xad7a42];

/** A timber deck hung from green steel arches, on piers in the lake. */
function bridge(net: RoadNet, maxSides: number) {
  const b = new Batch(maxSides), road = net.bridge;
  const deck = road.samples.filter((p) => overWater({ ...pointAt(road, p.s) }));
  const from = deck[0].s - 0.4, to = deck[deck.length - 1].s + 0.4, length = to - from;
  const at = (s: number) => {
    const { pos, tan, grade } = pointAt(road, s);
    return { x: pos.x, y: pos.y, z: pos.z, turn: Math.atan2(tan.x, tan.z), tip: -Math.atan(grade) };
  };
  const stand = (s: number) => {
    const p = at(s);
    b.from({ at: [p.x, p.y, p.z], turn: [p.tip, p.turn, 0] });
  };
  const planks = Math.round(length / PLANK);
  for (let i = 0; i < planks; i++) {
    stand(from + ((i + 0.5) * length) / planks);
    b.box(PLANKS[(i * 7) % 4], [ROAD_WIDTH_HALF * 2 + 0.5, 0.16, length / planks - 0.04], [0, -0.08, 0]);
  }
  // A second layer below, so no water shows between planks where the deck bends
  for (let s = from + 1; s < to; s += 1.5) {
    stand(s);
    b.box(DARK_WOOD, [ROAD_WIDTH_HALF * 2 + 0.3, 0.1, 1.9], [0, -0.24, 0]);
  }
  /** A straight bar between two spots given as distance along, sideways and up. */
  const bar = (color: number, w: number, h: number, [s1, side1, up1]: number[], [s2, side2, up2]: number[]) => {
    const p = [at(s1), at(s2)].map((q, i) => ({ x: q.x + Math.cos(q.turn) * [side1, side2][i], y: q.y + [up1, up2][i], z: q.z - Math.sin(q.turn) * [side1, side2][i] }));
    const dx = p[1].x - p[0].x, dy = p[1].y - p[0].y, dz = p[1].z - p[0].z, flat = Math.hypot(dx, dz);
    b.from({ at: [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2, (p[0].z + p[1].z) / 2], turn: [-Math.atan2(dy, flat), Math.atan2(dx, dz), 0] });
    b.box(color, [w, h, Math.hypot(flat, dy) + 0.06], [0, 0, 0]);
  };
  const EDGE = ROAD_WIDTH_HALF + 0.05, posts = Math.round(length / POST), step = length / posts;
  for (const side of [-EDGE, EDGE]) {
    for (let i = 0; i <= posts; i++) {
      stand(from + i * step);
      b.box(CREAM, [0.2, 1.25, 0.2], [side, 0.6, 0]).box(RED, [0.28, 0.12, 0.28], [side, 1.27, 0]);
      if (i === posts) continue;
      const s = from + i * step;
      bar(GREEN, 0.34, 0.5, [s, side, -0.36], [s + step, side, -0.36]);
      for (const up of [0.5, 1]) bar(PLANKS[0], 0.09, 0.14, [s, side, up], [s + step, side, up]);
    }
  }
  // Arches span the open water; each leans on piers at both feet.
  const open = length - 24, span = open / SPANS, ARC = 14, OUT = EDGE + 0.45;
  const arch = (t: number) => 4 * RISE * t * (1 - t) - 0.4;
  for (let n = 0; n < SPANS; n++) {
    const s0 = from + 12 + n * span;
    for (const side of [-OUT, OUT]) {
      for (let i = 0; i < ARC; i++) {
        const t = i / ARC, u = (i + 1) / ARC;
        bar(GREEN, 0.42, 0.55, [s0 + t * span, side, arch(t)], [s0 + u * span, side, arch(u)]);
        if (i > 1 && i < ARC - 1) {
          stand(s0 + t * span);
          b.cylinder(STEEL, [0.06, 0.06, arch(t)], [side, arch(t) / 2, 0], undefined, 6).box(BRASS, [0.62, 0.7, 0.3], [side, arch(t), 0]);
        }
      }
    }
    for (const t of [0.36, 0.5, 0.64]) bar(GREEN, 0.26, 0.3, [s0 + t * span, -OUT, arch(t)], [s0 + t * span, OUT, arch(t)]);
  }
  for (let n = 0; n <= SPANS; n++) {
    const p = at(from + 12 + n * span), height = p.y - WATER_LEVEL + 2.6;
    b.from({ at: [p.x, p.y, p.z], turn: [0, p.turn, 0] });
    for (const side of [-OUT, OUT]) {
      b.cylinder(CREAM, [0.75, 1, height], [side, -0.4 - height / 2, 0], undefined, 14).cylinder(DARK_WOOD, [1, 1, 0.35], [side, -0.45, 0], undefined, 14);
      b.box(RED, [0.9, 1.5, 0.9], [side, 0.5, 0]).ball(0xfff1c9, 0.34, [side, 1.6, 0], [1, 1, 1], 1);
    }
    b.box(GREEN, [OUT * 2, 0.5, 0.6], [0, -0.75, 0]);
  }
  return b.build();
}

export function Bridge({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const high = tier === "high";
  const parts = useMemo(() => tiles(bridge(ride.net, high ? 14 : 7), 5), [ride.net, high]);
  const material = useMemo(() => surface(tier, 0.6, { vertexColors: true }), [tier]);
  useDisposeOnChange(parts);
  useDisposeOnChange(useMemo(() => [material], [material]));
  return parts.map((g, i) => <mesh key={i} geometry={g} material={material} castShadow receiveShadow />);
}
