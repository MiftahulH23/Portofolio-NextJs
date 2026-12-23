import { fieldEdge, fieldLevel } from "./fields";
import type { RoadHit } from "./road";
import { AREAS, beside, type RoadNet } from "./net";

export const ROAD_WIDTH_HALF = 6;
export const WATER_LEVEL = -0.9;
/** Kept clear in the middle of the lake for the Main Machine. */
export const MACHINE = { x: 0, z: 14, r: 12 };

/** Width of the slope between a road's edge and the open land. */
const VERGE = 14;
/** Land starts to fall toward the water this far from it. */
export const BEACH = 24;
const ANCHOR_STEP = 12, WATER_DEPTH = 2.1;

export const smoothstep = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

const LAKE = { x: 0, z: 6 };
const lakeRadius = (a: number) => 62 + 6 * Math.sin(3 * a + 0.6) + 4 * Math.cos(2 * a);
const islandRadius = (a: number) => 186 + 6 * Math.sin(3 * a + 1) + 4 * Math.cos(5 * a);

/** Distance to the nearest water along a line through the island's middle; negative in the lake or the sea. */
export function shoreDistance(x: number, z: number): number {
  const lx = x - LAKE.x, lz = z - LAKE.z;
  return Math.min(Math.hypot(lx, lz) - lakeRadius(Math.atan2(lz, lx)), islandRadius(Math.atan2(z, x)) - Math.hypot(x, z));
}

/** The shoreline as points, for drawing. */
export const shoreline = (which: "lake" | "island", count = 96) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2, r = which === "lake" ? lakeRadius(a) : islandRadius(a), c = which === "lake" ? LAKE : { x: 0, z: 0 };
    return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
  });

const anchors = new WeakMap<RoadNet, { x: number; y: number; z: number }[]>();
function anchorsOf(net: RoadNet) {
  let list = anchors.get(net);
  if (!list) anchors.set(net, (list = net.loop.samples.filter((_, i) => i % ANCHOR_STEP === 0).map((p) => p.pos)));
  return list;
}

/** Broad hills that carry the road, so no stretch of it stands on a steep bank. */
function hills(net: RoadNet, x: number, z: number) {
  let sum = 0, weight = 0;
  for (const a of anchorsOf(net)) {
    const w = 1 / ((x - a.x) ** 2 + (z - a.z) ** 2 + 60);
    sum += a.y * w;
    weight += w;
  }
  return sum / weight;
}

const rolling = (x: number, z: number) => 0.9 * Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + 0.5 * Math.sin(x * 0.13 - z * 0.11);

/** A clear, level circle for the machine of an area; `turn` faces the road, and a little toward riders who come up it. */
export interface MachineGround { x: number; z: number; r: number; y: number; turn: number }
/** Level this far from the middle, then easing into the hills around it. */
const LEVEL = 12.2;
const grounds = new WeakMap<RoadNet, readonly MachineGround[]>();

/** The grounds of areas 2 to 6, in that order. */
export function machineGrounds(net: RoadNet): readonly MachineGround[] {
  let list = grounds.get(net);
  if (!list) grounds.set(net, (list = AREAS.slice(1).map((a) => findGround(net, a.x, a.z))));
  return list;
}

function findGround(net: RoadNet, ax: number, az: number): MachineGround {
  const { s } = net.nearestOn("loop", ax, az);
  for (let r = 22; r >= 14; r--) for (const side of [-1, 1]) for (const shift of [0, 8, -8, 16, -16]) {
    const { x, z, turn } = beside(net, "loop", s + shift, side * (r + 8.5));
    if (shoreDistance(x, z) <= r + 4.6 || Math.abs(net.nearest(x, z).lateral) <= r + 7.8) continue;
    const ring = Array.from({ length: 16 }, (_, i) => wildHeight(net, x + 17 * Math.cos((i * Math.PI) / 8), z + 17 * Math.sin((i * Math.PI) / 8)));
    // Nearer the low side than the high one: the land falls off faster toward the lake than it climbs.
    const low = Math.min(...ring), y = low + 0.3 * (Math.max(...ring) - low);
    return { x, z, r, y, turn: turn + 0.35 * side };
  }
  throw new Error(`no room for a machine near ${ax}, ${az}`);
}

/** Levelled for the mosque and the food stall, at the western end of the bridge. */
export const MOSQUE_GROUND = { x: 91, z: 24, r: 17, level: 11.5 }, STALL_GROUND = { x: 135, z: 10, r: 9, level: 4.6 };
/** For the guard post and the coffee stall at the eastern end, and for the truck among the palms. */
export const EAST_GROUND = { x: -139, z: -1, r: 19, level: 13 }, TRUCK_GROUND = { x: -44, z: 127, r: 12, level: 6.5 };
const plots = new WeakMap<RoadNet, { x: number; z: number; r: number; level: number; y: number }[]>();
function plotsOf(net: RoadNet) {
  let list = plots.get(net);
  if (!list) plots.set(net, (list = [MOSQUE_GROUND, STALL_GROUND, EAST_GROUND, TRUCK_GROUND].map((g) => ({ ...g, y: g === TRUCK_GROUND ? wildHeight(net, g.x, g.z) : net.nearestOn("loop", g.x, g.z).pos.y + 0.25 }))));
  return list;
}

/** The land around the rice fields eases into them over this distance. */
const FIELD_BANK = 8;
/** The road keeps its own height beside levelled ground: 0 on it, 1 away from it. */
const offRoad = (net: RoadNet, x: number, z: number) => smoothstep(ROAD_WIDTH_HALF + 0.3, ROAD_WIDTH_HALF + 4, Math.abs(net.nearest(x, z).lateral));

/** The land itself, and the bed of the lake and the sea. */
export function groundHeight(net: RoadNet, x: number, z: number): number {
  const wild = wildHeight(net, x, z);
  for (const g of machineGrounds(net)) {
    const d = Math.hypot(x - g.x, z - g.z);
    if (d < g.r) return g.y + (wild - g.y) * smoothstep(LEVEL, g.r, d);
  }
  for (const g of plotsOf(net)) {
    const d = Math.hypot(x - g.x, z - g.z);
    if (d < g.r) return wild + (g.y - wild) * (1 - smoothstep(g.level, g.r, d)) * offRoad(net, x, z);
  }
  const edge = fieldEdge(x, z);
  if (edge < FIELD_BANK) return wild + (fieldLevel(z) - wild) * (1 - smoothstep(0, FIELD_BANK, edge)) * offRoad(net, x, z);
  return wild;
}

/** The land before the machines' grounds were levelled. */
function wildHeight(net: RoadNet, x: number, z: number): number {
  const shore = shoreDistance(x, z);
  if (shore <= 0) return WATER_LEVEL - Math.min(WATER_DEPTH, -shore * 0.14);
  const a = net.nearestOn("loop", x, z), b = net.nearestOn("bridge", x, z);
  const da = Math.abs(a.lateral), db = Math.abs(b.lateral);
  // Where the two roads meet, their heights flow into each other.
  const wa = 1 / (Math.max(0, da - 5) + 0.5) ** 2, wb = 1 / (Math.max(0, db - 5) + 0.5) ** 2;
  const paved = (a.pos.y * wa + b.pos.y * wb) / (wa + wb);
  const away = Math.min(da, db), open = smoothstep(ROAD_WIDTH_HALF, ROAD_WIDTH_HALF + VERGE, away);
  const land = open === 0 ? paved : paved + (hills(net, x, z) + rolling(x, z) * smoothstep(18, 40, away) - paved) * open;
  const beach = WATER_LEVEL + shore * 0.05;
  // Across the bridge's approach the ground is as high as at its middle, so the deck starts without a step.
  const level = (1 - smoothstep(ROAD_WIDTH_HALF, 12, db)) * smoothstep(8, 16, shore);
  const inland = level > 0 ? shore + Math.max(0, shoreDistance(b.pos.x, b.pos.z) - shore) * level : shore;
  return beach + (land - beach) * smoothstep(0, BEACH, inland);
}

/** True where the bridge road has left the land, so it needs a deck and rails. */
export const overWater = (hit: RoadHit) => shoreDistance(hit.pos.x, hit.pos.z) < BEACH;

/** The bridge deck under this spot, or null where the road lies on the land. */
export function onBridge(net: RoadNet, x: number, z: number): RoadHit | null {
  const hit = net.nearestOn("bridge", x, z);
  return Math.abs(hit.lateral) <= ROAD_WIDTH_HALF && overWater(hit) ? hit : null;
}

/** What the wheels stand on. */
export const rideHeight = (net: RoadNet, x: number, z: number): number => onBridge(net, x, z)?.pos.y ?? groundHeight(net, x, z);
