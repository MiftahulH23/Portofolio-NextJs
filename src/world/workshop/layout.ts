import type { Circle } from "../city";
import { between, mulberry32, pick, type Rand } from "../random";
import { onBridge, shoreDistance } from "./island";
import { AREAS, type RoadId, type RoadNet } from "./net";
import { pointAt } from "./road";
import { GATE_POSTS, MAIN_GATE, type Obstacles } from "./ride";

export type ThingKind =
  | "factory" | "house" | "windmill" | "waterTower" | "crane" | "scaffold" | "pier"
  | "crates" | "pipes" | "logs" | "cart" | "bench" | "barrier" | "lamp" | "sign"
  | "round" | "pine" | "rock" | "bush" | "flowers" | "tuft";
/** `tint` picks a colour or variant; for a sign it is the area's index. */
export interface Thing { kind: ThingKind; x: number; z: number; turn: number; scale: number; tint: number }
export interface Fence { road: RoadId; from: number; to: number; side: 1 | -1 }
export interface Layout {
  things: Thing[];
  fences: Fence[];
  /** Kept free for the machines of areas 2 to 6; a building site until then. */
  reserved: Circle[];
  /** What stops the bike, grouped by the thing it belongs to. */
  solids: { owner: "site" | "fence" | ThingKind; circles: Circle[] }[];
  obstacles: Obstacles;
  /** The part of the obstacles that can hide the rider from the camera. */
  tall: Circle[];
}

const TALL: ReadonlySet<ThingKind> = new Set(["factory", "house", "windmill", "waterTower", "crane", "scaffold", "sign", "round", "pine"]);

/** Buildings and other landmarks that fill the view. */
export const BIG: ReadonlySet<ThingKind> = new Set(["factory", "house", "windmill", "waterTower", "crane"]);
export const FENCE_OFFSET = 9, FENCE_POST = 3;

/** Solid circles as [to the left, forward, radius] at scale 1. Kinds without an entry can be ridden through. */
const row = (half: number, r: number, n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [-half + (2 * half * i) / (n - 1), 0, r]);
const SOLID: Partial<Record<ThingKind, [number, number, number][]>> = {
  factory: row(6.4, 6.9, 5), house: row(1, 3.6, 2), windmill: [[0, 0, 2.6]], waterTower: [[0, 0, 3.2]], crane: [[0, 0, 1.7]], scaffold: row(2, 1.5, 4),
  crates: [[0, 0, 1.9]], pipes: row(0, 1, 2).map((_, i) => [0, i ? 1.6 : -1.6, 1.7]), logs: [[0, -1.2, 1.5], [0, 1.2, 1.5]], cart: [[0, 0, 1.7]], bench: row(0.8, 0.5, 3), barrier: row(1.3, 0.25, 5),
  lamp: [[0, 0, 0.35]], sign: row(1.6, 0.35, 6), round: [[0, 0, 0.45]], pine: [[0, 0, 0.45]], rock: [[0, 0, 1]],
};
const GAP = 2.5, FROM_ROAD = 8.1, FROM_SHORE = 4.6;

function circlesOf(t: Thing): Circle[] {
  const fx = Math.sin(t.turn), fz = Math.cos(t.turn);
  return (SOLID[t.kind] ?? []).map(([a, b, r]) => ({ x: t.x + (fz * a + fx * b) * t.scale, z: t.z + (-fx * a + fz * b) * t.scale, r: r * t.scale }));
}

/** Where riders look at it from: a spot beside a road, turned to face it. */
function beside(net: RoadNet, id: RoadId, s: number, side: number) {
  const { pos, tan } = pointAt(net[id], s);
  return { x: pos.x + tan.z * side, z: pos.z - tan.x * side, turn: Math.atan2(-tan.z * Math.sign(side), tan.x * Math.sign(side)) };
}

/** A clear circle next to each area, on the lake side where it fits. */
function machineGround(net: RoadNet): Circle[] {
  return AREAS.slice(1).map((a) => {
    const { s } = net.nearestOn("loop", a.x, a.z);
    for (let r = 22; r >= 14; r--) for (const side of [-1, 1]) for (const shift of [0, 8, -8, 16, -16]) {
      const { x, z } = beside(net, "loop", s + shift, side * (r + 8.5));
      if (shoreDistance(x, z) > r + 4.6 && Math.abs(net.nearest(x, z).lateral) > r + 7.8) return { x, z, r };
    }
    throw new Error(`no room for a machine at ${a.key}`);
  });
}

/** Short fences on the outside of the high road, with gaps to ride through. */
function highFences(net: RoadNet): Fence[] {
  const out: Fence[] = [], RUN = 12, EVERY = 24;
  for (let from = 0; from + RUN < net.loop.length; from += EVERY) {
    if (pointAt(net.loop, from).pos.y >= 6) out.push({ road: "loop", from, to: from + RUN, side: 1 });
  }
  return out;
}
const fenceCircles = (net: RoadNet, f: Fence): Circle[] =>
  Array.from({ length: Math.floor((f.to - f.from) / 0.75) + 1 }, (_, i) => ({ ...spot(beside(net, f.road, f.from + i * 0.75, f.side * FENCE_OFFSET)), r: 0.12 }));
const spot = ({ x, z }: { x: number; z: number }) => ({ x, z });

export function createLayout(net: RoadNet, seed = 7): Layout {
  const r = mulberry32(seed);
  const reserved = machineGround(net), fences = highFences(net);
  const things: Thing[] = [];
  const solids: Layout["solids"] = [];
  const taken: Circle[] = [...GATE_POSTS], tall: Circle[] = [];

  const keepFences = fences.filter((f) => fenceCircles(net, f).every((c) => reserved.every((g) => Math.hypot(c.x - g.x, c.z - g.z) > g.r + 0.5) && AREAS.every((a) => Math.hypot(c.x - a.x, c.z - a.z) > 14)));
  for (const f of keepFences) {
    const circles = fenceCircles(net, f);
    solids.push({ owner: "fence", circles });
    taken.push(...circles);
  }

  const fits = (t: Thing, circles: Circle[], onSite: boolean) => {
    const soft = circles.length === 0;
    if (!onSite && reserved.some((g) => Math.hypot(t.x - g.x, t.z - g.z) < g.r + (soft ? 0 : 0.5))) return false;
    if (Math.hypot(t.x - MAIN_GATE.x, t.z - MAIN_GATE.z) < 12) return false;
    if (soft) {
      return Math.abs(net.nearest(t.x, t.z).lateral) > 7.4 && shoreDistance(t.x, t.z) > 4 && taken.every((c) => Math.hypot(c.x - t.x, c.z - t.z) > c.r + 0.8);
    }
    return circles.every((c) =>
      Math.abs(net.nearest(c.x, c.z).lateral) - c.r > FROM_ROAD && shoreDistance(c.x, c.z) - c.r > FROM_SHORE &&
      (onSite || reserved.every((g) => Math.hypot(c.x - g.x, c.z - g.z) > g.r + c.r)) &&
      taken.every((o) => Math.hypot(c.x - o.x, c.z - o.z) - c.r - o.r > GAP));
  };
  const put = (t: Thing, onSite = false) => {
    const circles = circlesOf(t);
    if (!fits(t, circles, onSite)) return false;
    things.push(t);
    if (circles.length) solids.push({ owner: onSite ? "site" : t.kind, circles });
    taken.push(...circles);
    if (TALL.has(t.kind)) tall.push(...circles);
    return true;
  };
  const make = (kind: ThingKind, at: { x: number; z: number; turn: number }, scale = 1, tint = Math.floor(r() * 1000)): Thing => ({ kind, x: at.x, z: at.z, turn: at.turn, scale, tint });
  /** Tries spots near `s` on both sides until one is free. */
  const along = (kind: ThingKind, s: number, near: number, far: number, scale = 1, id: RoadId = "loop", tint?: number, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      const side = (r() < 0.5 ? -1 : 1) * between(r, near, far);
      if (put(make(kind, beside(net, id, s + between(r, -0.35, 0.35) * i, side), scale, tint))) return true;
    }
    return false;
  };

  AREAS.slice(1).forEach((a, i) => {
    const { s } = net.nearestOn("loop", a.x, a.z);
    // Turned toward riders who come up the road on its left.
    for (let shift = -9; shift < 9; shift += 1.5) {
      const p = beside(net, "loop", s + shift, 10.6), { tan } = pointAt(net.loop, s + shift);
      if (put(make("sign", { ...p, turn: Math.atan2(-tan.x, -tan.z) - 0.35 }, 1, i + 1), true)) return;
    }
    throw new Error(`no room for the sign of ${a.key}`);
  });

  const lap = net.loop.length;
  for (const at of [0.045, 0.6]) along("factory", lap * at, 20, 27);
  along("waterTower", lap * 0.2, 14, 26);
  for (const at of [0.41, 0.79]) along("windmill", lap * at, 13, 24);
  for (let i = 0; i < 17; i++) along("house", (lap * (i + 0.5)) / 17, 13.5, 20, between(r, 0.95, 1.2));
  for (const s of [22, 40, net.bridge.length - 40, net.bridge.length - 22]) along("house", s, 13.5, 18, 1, "bridge");

  reserved.forEach((g, i) => {
    const at = (a: number, d: number, turn = a) => ({ x: g.x + Math.cos(a) * d, z: g.z + Math.sin(a) * d, turn });
    put(make("crane", at(i * 1.7, g.r * 0.3), 1), true);
    for (let k = 0; k < 14; k++) {
      const kind = (["scaffold", "crates", "pipes", "logs"] as const)[k % 4];
      put(make(kind, at(i + k * 2.4, g.r * between(r, 0.45, 0.75), r() * 6), kind === "scaffold" ? 1.15 : 1), true);
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      put(make("barrier", at(a, g.r - 1.2, Math.PI / 2 - a)), true);
    }
  });

  for (let s = 10, i = 0; s < lap; s += 24, i++) {
    const side = i % 2 ? 9 : -9;
    if (!put(make("lamp", beside(net, "loop", s, side)))) put(make("lamp", beside(net, "loop", s + 3, -side)));
  }
  for (let i = 0; i < 46; i++) along(pick(r, ["crates", "logs", "cart", "bench", "bench", "pipes", "rock"] as const), (lap * (i + 0.5)) / 46, 10.5, 14);

  shores(net, r).forEach((p) => things.push(make("pier", p)));

  const anywhere = () => ({ x: between(r, -188, 188), z: between(r, -188, 188), turn: r() * 6.28 });
  const nearRoad = (lo: number, hi: number) => ({ ...beside(net, "loop", r() * lap, (r() < 0.5 ? -1 : 1) * between(r, lo, hi)), turn: r() * 6.28 });
  const scatter = (kind: () => ThingKind, count: number, where: () => { x: number; z: number; turn: number }, size: [number, number]) => {
    for (let placed = 0, tries = 0; placed < count && tries < count * 12; tries++) if (put(make(kind(), where(), between(r, ...size)))) placed++;
  };
  const tree = (): ThingKind => (r() < 0.38 ? "pine" : "round");
  scatter(tree, 130, () => nearRoad(10, 30), [0.85, 1.5]);
  scatter(tree, 120, anywhere, [0.9, 1.7]);
  scatter(() => "rock", 34, () => nearRoad(10, 40), [0.5, 1.3]);
  scatter(() => "bush", 170, () => nearRoad(8, 26), [0.7, 1.4]);
  scatter(() => "flowers", 120, () => nearRoad(8, 20), [0.8, 1.4]);
  scatter(() => "tuft", 420, () => nearRoad(7.5, 24), [0.7, 1.5]);

  return { things, fences: keepFences, reserved, solids, obstacles: { rects: [], circles: solids.flatMap((s) => s.circles) }, tall };
}

/** Three spots on the lake and two on the sea, facing the water. */
function shores(net: RoadNet, r: Rand) {
  const out: { x: number; z: number; turn: number }[] = [];
  for (const [a, sea] of [[0.25, false], [1.35, false], [2.6, false], [-2.2, true], [0.4, true]] as const) {
    for (let turn = a; turn < a + 2; turn += 0.1 + r() * 0.02) {
      let d = sea ? 150 : 30;
      while (shoreDistance(Math.cos(turn) * d, Math.sin(turn) * d) > 0 === sea) d += 0.25;
      const x = Math.cos(turn) * d, z = Math.sin(turn) * d, way = sea ? 1 : -1;
      if (onBridge(net, x, z) || Math.abs(net.nearestOn("bridge", x, z).lateral) < 16) continue;
      out.push({ x, z, turn: Math.atan2(Math.cos(turn) * way, Math.sin(turn) * way) });
      break;
    }
  }
  return out;
}
