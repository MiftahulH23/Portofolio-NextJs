import type { Circle } from "../city";
import { between, mulberry32, pick, type Rand } from "../random";
import { type Board, BOARD, placeBoards } from "./boards";
import { type MachineGround, machineGrounds, onBridge, shoreDistance } from "./island";
import { MILL, type Mill, millSpot } from "./mill";
import { type AreaKey, AREAS, beside, type RoadId, type RoadNet } from "./net";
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
  boards: Board[];
  mill: Mill;
  /** Where the letters of the post tower's game wait, facing the road. */
  letterBoxes: { x: number; z: number; turn: number }[];
  fences: Fence[];
  /** Kept free for the machines of areas 2 to 6. */
  reserved: readonly MachineGround[];
  /** What stops the bike, grouped by the thing it belongs to. */
  solids: { owner: "site" | "machine" | "board" | "mill" | "letterBox" | "fence" | ThingKind; circles: Circle[] }[];
  obstacles: Obstacles;
  /** The part of the obstacles that can hide the rider from the camera. */
  tall: Circle[];
}

const TALL: ReadonlySet<ThingKind> = new Set(["factory", "house", "windmill", "waterTower", "crane", "scaffold", "sign", "round", "pine"]);

/** Buildings and other landmarks that fill the view. */
export const BIG: ReadonlySet<ThingKind> = new Set(["factory", "house", "windmill", "waterTower", "crane"]);
export const FENCE_OFFSET = 9, FENCE_POST = 3;

/** How far from its middle a tall thing hides what is behind it, at scale 1. */
const HIDES: Partial<Record<ThingKind, number>> = { round: 2.2, pine: 1.9, house: 5, factory: 13, waterTower: 3.8, windmill: 3.4 };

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

/** `machines` are what stops the bike at each machine, from the middle of its ground; an area without one is a building site. */
export function createLayout(net: RoadNet, machines: Partial<Record<AreaKey, Circle[]>> = {}, seed = 7): Layout {
  const r = mulberry32(seed);
  const reserved = machineGrounds(net), fences = highFences(net);
  const things: Thing[] = [];
  const solids: Layout["solids"] = [];
  const taken: Circle[] = [...GATE_POSTS], tall: Circle[] = [];

  const keepFences = fences.filter((f) => fenceCircles(net, f).every((c) => reserved.every((g) => Math.hypot(c.x - g.x, c.z - g.z) > g.r + 0.5) && AREAS.every((a) => Math.hypot(c.x - a.x, c.z - a.z) > 14)));
  for (const f of keepFences) {
    const circles = fenceCircles(net, f);
    solids.push({ owner: "fence", circles });
    taken.push(...circles);
  }

  AREAS.slice(1).forEach(({ key }, i) => {
    const own = machines[key], { x, z, turn } = reserved[i], fx = Math.sin(turn), fz = Math.cos(turn);
    if (!own) return;
    const circles = own.map((c) => ({ x: x + fz * c.x + fx * c.z, z: z - fx * c.x + fz * c.z, r: c.r }));
    solids.push({ owner: "machine", circles });
    taken.push(...circles);
    tall.push(...circles);
  });

  const mill = millSpot(net), house = [{ x: mill.x, z: mill.z, r: MILL.r }];
  solids.push({ owner: "mill", circles: house });
  taken.push(...house);
  tall.push(...house);

  const fits = (t: { x: number; z: number }, circles: Circle[], onSite: boolean) => {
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
  /** Lines of sight from the road to spots across each board, as [x, z, dx, dz]. */
  const sights: [number, number, number, number][] = [];
  const hidesBoard = (t: Thing) => {
    const reach = (HIDES[t.kind] ?? 0) * t.scale;
    return reach > 0 && sights.some(([x, z, dx, dz]) => {
      const k = Math.min(1, Math.max(0, ((t.x - x) * dx + (t.z - z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x + dx * k - t.x, z + dz * k - t.z) < reach;
    });
  };
  const put = (t: Thing, onSite = false) => {
    const circles = circlesOf(t);
    if (!fits(t, circles, onSite) || hidesBoard(t)) return false;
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

  const boards = placeBoards(net, (b) => {
    const half = BOARD[b.form].w / 2 - 0.1, n = Math.ceil((half * 2) / 0.7), fx = Math.sin(b.turn), fz = Math.cos(b.turn);
    const circles = row(half, 0.4, n).map(([a, , rad]) => ({ x: b.x + fz * a, z: b.z - fx * a, r: rad }));
    if (!fits(b, circles, false)) return false;
    solids.push({ owner: "board", circles });
    taken.push(...circles);
    tall.push(...circles);
    return true;
  });

  const post = net.nearestOn("loop", AREAS[5].x, AREAS[5].z).s, tower = reserved[4];
  const letterBoxes = [-38, 24, 40].map((from) => {
    for (let k = 0; k < 24; k++) for (const side of [-1, 1]) {
      const b = beside(net, "loop", post + from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5, side * 9), circles = [{ x: b.x, z: b.z, r: 0.45 }];
      const away = Math.hypot(b.x - tower.x, b.z - tower.z);
      if (away < 21 || away > 57 || !fits(b, circles, false)) continue;
      solids.push({ owner: "letterBox", circles });
      taken.push(...circles);
      return b;
    }
    throw new Error("no room for a letter box");
  });

  for (const b of boards) {
    const { s } = net.nearestOn("loop", b.x, b.z), half = BOARD[b.form].w / 2;
    for (const d of [-32, -20, -12, 12, 20, 32]) for (const side of [-half, -half / 2, 0, half / 2, half]) {
      const { x, z } = pointAt(net.loop, s + d).pos;
      sights.push([x, z, b.x + Math.cos(b.turn) * side - x, b.z - Math.sin(b.turn) * side - z]);
    }
  }

  const lap = net.loop.length;
  for (const at of [0.045, 0.6]) along("factory", lap * at, 20, 27);
  along("waterTower", lap * 0.2, 14, 26);
  for (const at of [0.41, 0.79]) along("windmill", lap * at, 13, 24);
  for (let i = 0; i < 17; i++) along("house", (lap * (i + 0.5)) / 17, 13.5, 20, between(r, 0.95, 1.2));
  for (const s of [22, 40, net.bridge.length - 40, net.bridge.length - 22]) along("house", s, 13.5, 18, 1, "bridge");

  reserved.forEach((g, i) => {
    const at = (a: number, d: number, turn = a) => ({ x: g.x + Math.cos(a) * d, z: g.z + Math.sin(a) * d, turn });
    if (machines[AREAS[i + 1].key]) {
      // The yard round a finished machine: its stores and somewhere to sit and watch.
      for (let k = 0; k < 16; k++) {
        const kind = (["bench", "crates", "lamp", "pipes", "cart", "bench", "logs", "crates"] as const)[k % 8], a = i + k * 0.79;
        const spot = at(a, g.r * between(r, 0.62, 0.9), kind === "bench" ? -Math.PI / 2 - a : r() * 6);
        // The way in, and the view of the machine from the road, stay open.
        if (kind === "bench" || kind === "lamp" || Math.cos(a) * Math.sin(g.turn) + Math.sin(a) * Math.cos(g.turn) < 0.62) put(make(kind, spot), true);
      }
      for (let k = 0; k < 40; k++) put(make((["flowers", "bush", "tuft", "flowers"] as const)[k % 4], at(r() * 6.28, g.r * between(r, 0.5, 0.98), r() * 6), between(r, 0.7, 1.2)), true);
      return;
    }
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

  shores(net, r, mill).forEach((p) => things.push(make("pier", p)));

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

  return { things, boards, mill, letterBoxes, fences: keepFences, reserved, solids, obstacles: { rects: [], circles: solids.flatMap((s) => s.circles) }, tall };
}

/** Three spots on the lake and two on the sea, facing the water. */
function shores(net: RoadNet, r: Rand, mill: Mill) {
  const out: { x: number; z: number; turn: number }[] = [];
  for (const [a, sea] of [[0.25, false], [1.35, false], [2.6, false], [-2.2, true], [0.4, true]] as const) {
    for (let turn = a; turn < a + 2; turn += 0.1 + r() * 0.02) {
      let d = sea ? 150 : 30;
      while (shoreDistance(Math.cos(turn) * d, Math.sin(turn) * d) > 0 === sea) d += 0.25;
      const x = Math.cos(turn) * d, z = Math.sin(turn) * d, way = sea ? 1 : -1;
      if (onBridge(net, x, z) || Math.hypot(x - mill.x, z - mill.z) < 14 || Math.abs(net.nearestOn("bridge", x, z).lateral) < 16) continue;
      out.push({ x, z, turn: Math.atan2(Math.cos(turn) * way, Math.sin(turn) * way) });
      break;
    }
  }
  return out;
}
