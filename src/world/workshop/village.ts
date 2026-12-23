import type { Circle } from "../geometry";
import { EAST_GROUND, groundHeight, MOSQUE_GROUND, STALL_GROUND, TRUCK_GROUND } from "./island";
import { AREAS, beside, type RoadNet } from "./net";

export interface Building { kind: "mosque" | "stall" | "teaCart" | "guardPost" | "coffee" | "truck"; x: number; z: number; turn: number; circles: Circle[] }
export interface Pavement { points: { x: number; y: number; z: number }[] }
export interface Village { buildings: Building[]; pavements: Pavement[] }

/** Width of a pavement, and how far its middle is from the middle of the road: past the lamps and the robots. */
export const PAVEMENT = 1.8, FROM_ROAD = 10.6;
/** The mosque's yard reaches this far from the middle of the building. */
export const YARD = 10.5;

/** What stops the visitor, as [to the left, forward, radius] from the middle. */
const STALL: [number, number, number][] = [[-1.4, -0.85, 1.3], [0, -0.85, 1.2], [1.4, -0.85, 1.3], [-1, 1.1, 1.05], [0, 1.1, 1.05], [1, 1.1, 1.05], [-2.25, 1.9, 0.15], [2.25, 1.9, 0.15]];
const SOLID: Record<Building["kind"], [number, number, number][]> = {
  mosque: [...[-2.3, 0.7, 4.1].flatMap((ahead): [number, number, number][] => [[-2.3, ahead, 2.4], [0, ahead, 2.4], [2.3, ahead, 2.4]]), [5.3, -1.6, 1.1], [5.3, -3, 1.1], [-4.4, -4.4, 1.2]],
  stall: STALL, coffee: STALL,
  guardPost: [[-0.7, -0.5, 1], [0.7, -0.5, 1], [-0.7, 0.55, 1], [0.7, 0.55, 1], [0, 1.6, 0.3]],
  // The heap of fruit lies behind it.
  truck: [[0, 1.5, 1.15], [0, 0, 1.15], [0, -1.5, 1.15], [0.2, -4, 1.3]],
  teaCart: [[-0.45, 0, 0.6], [0.35, 0, 0.6]],
};
/** A spot measured from a building: `left` of it and `ahead` of its front. */
export const from = ({ x, z, turn }: { x: number; z: number; turn: number }, left: number, ahead: number) => ({ x: x + Math.cos(turn) * left + Math.sin(turn) * ahead, z: z - Math.sin(turn) * left + Math.cos(turn) * ahead });

/** Scooters left beside a building: to the left, forward, and how they are turned. */
const PARKED_BESIDE: Partial<Record<Building["kind"], [number, number, number][]>> = { stall: [[4.1, 0.9, 0.5], [5.2, 0.7, 0.35]], mosque: [[4.6, 7.9, 2.9], [5.8, 7.8, 3.05]] };
export const scootersOf = (buildings: readonly Building[]) => buildings.flatMap((b) => (PARKED_BESIDE[b.kind] ?? []).map(([left, ahead, turn]) => ({ ...from(b, left, ahead), turn: b.turn + turn })));

function building(net: RoadNet, kind: Building["kind"], at: { x: number; z: number }, turn?: number): Building {
  const { pos } = net.nearestOn("loop", at.x, at.z), place = { x: at.x, z: at.z, turn: turn ?? Math.atan2(pos.x - at.x, pos.z - at.z) };
  return { kind, ...place, circles: [...SOLID[kind], ...(PARKED_BESIDE[kind] ?? []).map(([left, ahead]): [number, number, number] => [left, ahead, 0.6])].map(([left, ahead, r]) => ({ ...from(place, left, ahead), r })) };
}

/** Where the loop passes the western end of the bridge. */
export const junctionOf = (net: RoadNet) => net.nearestOn("loop", net.bridge.samples[0].pos.x, net.bridge.samples[0].pos.z).s;

export function buildingsOf(net: RoadNet): Building[] {
  return [building(net, "mosque", MOSQUE_GROUND), building(net, "stall", STALL_GROUND), building(net, "teaCart", beside(net, "loop", junctionOf(net) - 9, 13.2)),
    building(net, "guardPost", { x: EAST_GROUND.x + 3, z: EAST_GROUND.z - 8 }), building(net, "coffee", { x: EAST_GROUND.x + 1.5, z: EAST_GROUND.z + 7 }), building(net, "truck", TRUCK_GROUND, PARKED)];
}

/** Which way the palm truck points: along the road, with its side to it. */
const PARKED = 0.83;

const SHORTEST = 12;
/** The stretches beside the loop, a point every metre, where a pavement has room. */
function stretches(net: RoadNet, solid: readonly Circle[], from: number, to: number, side: number): Pavement[] {
  const out: Pavement[] = [];
  let run: Pavement["points"] = [];
  const end = () => {
    if (run.length > SHORTEST) out.push({ points: run });
    run = [];
  };
  for (let s = from; s <= to; s++) {
    const { x, z } = beside(net, "loop", s, side);
    if (Math.abs(net.nearest(x, z).lateral) < FROM_ROAD - 1 || solid.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + PAVEMENT / 2 + 0.15)) end();
    else run.push({ x, y: groundHeight(net, x, z), z });
  }
  end();
  return out;
}

/** Along both sides of the road through the centre, and from there to the mosque's steps. */
export function centrePavements(net: RoadNet, solid: readonly Circle[], buildings: readonly Building[]): Pavement[] {
  const s = junctionOf(net), along = [FROM_ROAD, -FROM_ROAD].flatMap((side) => stretches(net, solid, s - 38, s + 40, side));
  const mosque = buildings.find((b) => b.kind === "mosque")!, door = from(mosque, 0, 7.4);
  const near = along.flatMap((p) => p.points).reduce((a, b) => (Math.hypot(b.x - door.x, b.z - door.z) < Math.hypot(a.x - door.x, a.z - door.z) ? b : a));
  const n = Math.ceil(Math.hypot(near.x - door.x, near.z - door.z));
  const path = Array.from({ length: n + 1 }, (_, i) => {
    const x = door.x + ((near.x - door.x) * i) / n, z = door.z + ((near.z - door.z) * i) / n;
    return { x, y: groundHeight(net, x, z), z };
  });
  return [...along, { points: path }];
}

/** The longest free stretch near each area. */
export function areaPavements(net: RoadNet, solid: readonly Circle[], before: readonly Pavement[]): Pavement[] {
  const out: Pavement[] = [];
  for (const a of AREAS) {
    const { s } = net.nearestOn("loop", a.x, a.z);
    const best = [FROM_ROAD, -FROM_ROAD].flatMap((side) => stretches(net, solid, s - 26, s + 26, side)).filter((p) => p.points.every((q) => pavementGap(before, q.x, q.z) > PAVEMENT)).sort((p, q) => q.points.length - p.points.length)[0];
    if (best) out.push(best);
  }
  return out;
}

/** How far a spot is from the middle of the nearest pavement. */
export function pavementGap(pavements: readonly Pavement[], x: number, z: number): number {
  let best = Infinity;
  for (const { points } of pavements) {
    const a = points[0], reach = points.length * 1.2;
    if (Math.hypot(a.x - x, a.z - z) - reach > best) continue;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], dx = q.x - p.x, dz = q.z - p.z, t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(p.x + dx * t - x, p.z + dz * t - z));
    }
  }
  return best;
}
