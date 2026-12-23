import type { Circle } from "../geometry";
import { strideRate } from "./gait";
import { BUNDS, FIELD, MUD_DOWN, PLOTS } from "./fields";
import { groundHeight } from "./island";
import type { Layout, Thing } from "./layout";
import { type AreaKey, AREAS, beside, type RoadNet } from "./net";
import { type Building, from, type Pavement } from "./village";

/** Who it is; what each one wears is up to whoever draws them. */
export type LookId = "student" | "farmer" | "mother" | "worker" | "teacher" | "imam" | "elder" | "cook" | "guest" | "tea" | "grandmother" | "cleaner" | "banker" | "paddy" | "planter" | "harvester" | "loader" | "guard" | "brewer" | "police";
interface Spot { x: number; z: number }

/** Mutable on purpose, like the ride they belong to. */
export interface Villager {
  x: number; y: number; z: number; heading: number; v: number;
  /** Counts strides, for the legs. */
  phase: number;
  look: LookId; does: "walk" | "stand" | "sit" | "work" | "direct";
  /** Seconds left of greeting the visitor. */
  greet: number;
  /** In conversation with the visitor. */
  talking: boolean;
  /** How far work has been laid aside for the visitor, 0 to 1. */
  rests: number;
  /** How far the head is turned from straight ahead. */
  turn: number;
  /** In the visitor's way; whoever is within a building isn't. */
  solid: boolean;
  /** Which way they face when nothing is the matter. */
  home: number;
  /** A walker's own stretch of pavement, with the distance to each point along it. */
  beat: { points: Pavement["points"]; far: number[] } | null;
  at: number; way: 1 | -1;
  /** Seconds before going on, and seconds of having been held up. */
  pause: number; held: number;
}

export const VILLAGER_RADIUS = 0.3;
/** How long a greeting takes. */
export const GREETS = 2.4;
const PACE: Partial<Record<LookId, number>> = { farmer: 1.05, mother: 1.15 }, USUAL = 1.3;
const HEARS = 18, SEES = 6, KEEPS = 1.9, WAITS = 3, TURNS = 3, LOOKS = 4, NECK = 1.15;
/** Beats are at least this long, and a pavement twice as long as a good one is shared by two. */
const SHORTEST = 9, SHARED = 32, BETWEEN = 3;

const short = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (now: number, to: number, most: number) => now + Math.min(most, Math.max(-most, short(to - now)));

/** Where a house on posts stands: level with the ground at the foot of its stairs. */
export function stiltGround(net: RoadNet, t: Pick<Thing, "x" | "z" | "turn" | "scale">) {
  const foot = from(t, 0, 4.2 * t.scale);
  return groundHeight(net, foot.x, foot.z);
}

const PORCH = { left: -1.7, ahead: 2.05, up: 1.3 };
/** The walkers' stretches, longest first, none of them touching another. */
function beatsOf({ village }: Layout, near: Spot): NonNullable<Villager["beat"]>[] {
  const close = village.pavements.filter(({ points }) => points.some((p) => Math.hypot(p.x - near.x, p.z - near.z) < 45));
  const cut = close.flatMap(({ points }) => {
    if (points.length < SHARED) return [points];
    const half = Math.floor(points.length / 2);
    return [points.slice(0, half - BETWEEN), points.slice(half + BETWEEN)];
  }).map((points) => points.slice(1, -1)).filter((p) => p.length >= SHORTEST);
  // Where two pavements meet, one of them is nobody's beat.
  const apart: Pavement["points"][] = [];
  for (const points of cut.sort((a, b) => b.length - a.length)) if (apart.every((o) => o.every((p) => points.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 1.6)))) apart.push(points);
  return apart.map((points) => {
    const far = [0];
    for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
    return { points, far };
  });
}

function along({ points, far }: NonNullable<Villager["beat"]>, at: number) {
  let i = 1;
  while (i < far.length - 1 && far[i] < at) i++;
  const a = points[i - 1], b = points[i], t = (at - far[i - 1]) / (far[i] - far[i - 1]);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(b.x - a.x, b.z - a.z) };
}

const WALKERS: LookId[] = ["teacher", "farmer", "mother", "worker"];

/** In the middle of the pavement near an area, looking across the road. */
function byArea(net: RoadNet, { village }: Layout, key: AreaKey) {
  const area = AREAS.find((a) => a.key === key)!, far = (p: Spot) => Math.hypot(p.x - area.x, p.z - area.z);
  const { points } = village.pavements.reduce((a, b) => (Math.min(...b.points.map(far)) < Math.min(...a.points.map(far)) ? b : a));
  return facingRoad(net, points[points.length >> 1]);
}
const away = (p: { x0: number; x1: number; z1: number }, at: Spot) => Math.hypot((p.x0 + p.x1) / 2 - at.x, p.z1 - at.z);
const facingRoad = (net: RoadNet, { x, z }: Spot) => {
  const { pos } = net.nearestOn("loop", x, z);
  return { x, z, turn: Math.atan2(pos.x - x, pos.z - z) };
};
/** On the grass behind the pavement of the centre, as near to the junction as there is room. */
function besideCentre(net: RoadNet, { village, obstacles }: Layout, near: Spot) {
  const { s } = net.nearestOn("loop", near.x, near.z);
  for (let d = 5; d < 40; d++) for (const along of [d, -d]) for (const side of [13, -13]) {
    const p = beside(net, "loop", s + along, side);
    if (Math.abs(net.nearest(p.x, p.z).lateral) > 12 && obstacles.circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r + 1.4) && village.pavements.every(({ points }) => points.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 2))) return facingRoad(net, p);
  }
  throw new Error("no room in the centre");
}

/** At a corner where the bridge road meets the loop, between the road and the pavement, facing the junction. */
function corner(net: RoadNet, { obstacles, village }: Layout, { x, z }: Spot) {
  const { s } = net.nearestOn("loop", x, z);
  for (let d = 8.6; d < 16; d += 0.4) for (const along of [-d, d]) {
    const p = beside(net, "loop", s + along, -8.7);
    if (Math.abs(net.nearest(p.x, p.z).lateral) > 8.3 && obstacles.circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r + 1.2) && village.pavements.every(({ points }) => points.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.5))) return { x: p.x, z: p.z, turn: Math.atan2(x - p.x, z - p.z) };
  }
  throw new Error("no room at the junction");
}

export function createVillagers(net: RoadNet, layout: Layout): Villager[] {
  const { buildings } = layout.village, junction = net.bridge.samples[0].pos, of = (kind: Building["kind"]) => buildings.find((b) => b.kind === kind)!;
  const plain = { v: 0, phase: 0, greet: 0, talking: false, rests: 0, turn: 0, at: 0, way: 1 as const, pause: 0, held: 0 };
  const placed = (look: LookId, b: { x: number; z: number; turn: number }, left: number, ahead: number, turn: number, does: Exclude<Villager["does"], "walk"> = "stand", solid = true, y?: number): Villager => {
    const p = from(b, left, ahead), heading = b.turn + turn;
    return { ...plain, ...p, y: y ?? groundHeight(net, p.x, p.z), heading, home: heading, look, does, solid, beat: null };
  };
  const walkers = beatsOf(layout, junction).slice(0, WALKERS.length).map((beat, i): Villager => {
    const at = beat.far[beat.far.length - 1] * (0.25 + 0.12 * i), way = i % 2 ? -1 : 1, { heading, ...p } = along(beat, at), facing = way > 0 ? heading : heading + Math.PI;
    return { ...plain, ...p, heading: facing, home: facing, look: WALKERS[i], does: "walk", solid: true, beat, at, way };
  });
  const mosque = of("mosque"), stall = of("stall"), cart = of("teaCart");
  const guardPost = of("guardPost"), coffee = of("coffee"), truck = of("truck"), truckside = { ...truck, turn: facingRoad(net, truck).turn };
  // Where the path into the rice fields begins, and a plot just being planted beside it.
  const path = BUNDS.filter((b) => b.along === "z").reduce((a, b) => (b.x1 - b.x0 > a.x1 - a.x0 ? b : a)), bank = { x: path.x1 + 1.2, z: FIELD.z1 - 1.1, turn: 0 }, wet = PLOTS.filter((p) => p.crop === "young").reduce((a, b) => (away(b, bank) < away(a, bank) ? b : a));
  const house = layout.things.filter((t) => t.stilts).sort((a, b) => Math.hypot(a.x - junction.x, a.z - junction.z) - Math.hypot(b.x - junction.x, b.z - junction.z))[0];
  return [
    ...walkers,
    placed("imam", mosque, -3.6, 8.1, -Math.PI / 2 + 0.35), placed("elder", mosque, -5.1, 8.1, Math.PI / 2 - 0.35),
    placed("cook", stall, 0.5, -0.95, 0, "stand", false), placed("guest", stall, 1.05, 0.42, 0, "sit", false),
    placed("tea", cart, 0.1, -1.05, 0), placed("cleaner", besideCentre(net, layout, junction), 0, 0, 0),
    placed("student", byArea(net, layout, "education"), 0, 0, 0), placed("banker", byArea(net, layout, "experience"), 0, 0, 0),
    placed("paddy", bank, 0, 0, 0), placed("planter", { x: (wet.x0 + wet.x1) / 2, z: wet.z1 - 2.2, turn: 0 }, 0, 0, 0.5, "work", false, wet.level - MUD_DOWN),
    placed("harvester", truckside, -1.2, 2.9, 0), placed("loader", truck, 0.2, -6.1, 0, "work"),
    placed("police", corner(net, layout, junction), 0, 0, 0, "direct"),
    placed("guard", guardPost, 1.9, 2.4, 0), placed("brewer", coffee, 0.5, -0.95, 0, "stand", false),
    placed("grandmother", house, PORCH.left * house.scale, PORCH.ahead * house.scale, 0, "stand", false, stiltGround(net, house) + PORCH.up * house.scale),
  ];
}

/** Walks a stretch up and down. Somebody ahead is waited for; if they stay, it goes back the other way. */
function stroll(v: Villager, beat: NonNullable<Villager["beat"]>, others: readonly Spot[], dt: number) {
  const { heading } = along(beat, v.at), want = v.way > 0 ? heading : heading + Math.PI, f = { x: Math.sin(want), z: Math.cos(want) };
  const blocked = others.some((o) => {
    const dx = o.x - v.x, dz = o.z - v.z;
    return Math.hypot(dx, dz) < KEEPS && dx * f.x + dz * f.z > -0.2;
  });
  v.held = blocked ? v.held + dt : 0;
  if (v.held > WAITS) {
    v.way = v.way > 0 ? -1 : 1;
    v.held = 0;
    v.v = 0;
    return;
  }
  const facing = Math.abs(short(want - v.heading)) < 0.35, stop = blocked || v.pause > 0;
  if (!stop) v.heading = toward(v.heading, want, TURNS * dt);
  const pace = stop || !facing ? 0 : PACE[v.look] ?? USUAL;
  v.v += (pace - v.v) * Math.min(1, dt * 6);
  if (v.v < 0.02) v.v = 0;
  const end = beat.far[beat.far.length - 1], next = v.at + v.v * v.way * dt;
  v.at = Math.min(end, Math.max(0, next));
  if (v.way > 0 ? next >= end : next <= 0) Object.assign(v, { way: -v.way, v: 0, pause: 1.5 + (v.at % 1) * 2 });
  const { x, y, z } = along(beat, v.at);
  Object.assign(v, { x, y, z });
}

/** `others` are things left on the pavement, such as the visitor's bike. With `still` nobody moves but their head. */
export function stepVillagers(villagers: readonly Villager[], visitor: Spot, others: readonly Spot[], dt: number, still = false) {
  for (const v of villagers) {
    const dx = visitor.x - v.x, dz = visitor.z - v.z, to = Math.atan2(dx, dz), greeting = v.greet > 0 || v.talking;
    v.greet = Math.max(0, v.greet - dt);
    v.pause = Math.max(0, v.pause - dt);
    if (!still) {
      v.rests = Math.min(1, Math.max(0, v.rests + (greeting ? 3 : -2) * dt));
      if (greeting) {
        v.v += (0 - v.v) * Math.min(1, dt * 9);
        if (v.v < 0.05) v.v = 0;
        if (v.does !== "sit") v.heading = toward(v.heading, to, TURNS * dt);
      } else if (v.beat) stroll(v, v.beat, [visitor, ...others], dt);
      else v.heading = toward(v.heading, v.home, TURNS * 0.5 * dt);
      v.phase += strideRate(v.v) * dt;
    }
    const looks = greeting || (Math.hypot(dx, dz) < SEES && Math.abs(short(to - v.heading)) < 1.9);
    v.turn = toward(v.turn, looks ? Math.min(NECK, Math.max(-NECK, short(to - v.heading))) : 0, LOOKS * dt);
  }
}

/** The bell, or a wave of the visitor's hand. */
export function greetVillagers(villagers: readonly Villager[], visitor: Spot) {
  for (const v of villagers) if (Math.hypot(v.x - visitor.x, v.z - visitor.z) < HEARS) v.greet = GREETS;
}

/** What they take up, of those within `reach`. */
export const villagerSolids = (villagers: readonly Villager[], at: Spot, reach: number): Circle[] =>
  villagers.filter((v) => v.solid && Math.hypot(v.x - at.x, v.z - at.z) < reach).map(({ x, z }) => ({ x, z, r: VILLAGER_RADIUS }));
