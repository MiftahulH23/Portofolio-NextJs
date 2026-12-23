import { mulberry32 } from "../../random";
import { rideHeight, ROAD_WIDTH_HALF } from "../island";
import type { Layout } from "../layout";
import { AREAS, createNet, type RoadId, type RoadNet } from "../net";
import { pointAt } from "../road";

/** A place on the road net. */
export interface Stop { road: RoadId; s: number }
/** Where a parcel is handed over: on the road's edge, in front of the house at `door`. */
export interface Address extends Stop { x: number; y: number; z: number; door: { x: number; z: number } }
export interface Round { stops: Address[]; /** Seconds. */ limit: number }

export const PARCELS = 5;
/** Riding this near to an address hands the parcel over. */
export const HAND_OVER = 3.4;
const EDGE = ROAD_WIDTH_HALF - 2;

/** In front of the post tower, facing the way the road runs. */
export const POST_POSE = ((net) => {
  const { s } = net.nearestOn("loop", AREAS[5].x, AREAS[5].z), { pos, tan } = pointAt(net.loop, s);
  return { x: pos.x, y: rideHeight(net, pos.x, pos.z), z: pos.z, heading: Math.atan2(tan.x, tan.z), road: "loop" as const, s };
})(createNet());
const HEARS = 20;
/** Near enough to the post tower to be given parcels. */
export const atPost = (x: number, z: number) => Math.hypot(x - POST_POSE.x, z - POST_POSE.z) < HEARS;

export function addressesOf(net: RoadNet, layout: Layout): Address[] {
  return layout.things.filter((t) => t.kind === "house").map((t) => {
    const { road, s, lateral } = net.nearest(t.x, t.z), { pos, tan } = pointAt(net[road], s), l = Math.hypot(tan.x, tan.z), side = Math.sign(lateral) * EDGE;
    const x = pos.x + (tan.z / l) * side, z = pos.z - (tan.x / l) * side;
    return { road, s, x, y: rideHeight(net, x, z), z, door: { x: t.x, z: t.z } };
  });
}

/** A run along one road, from one distance to another; on the loop these may lie outside a single lap. */
interface Leg { road: RoadId; from: number; to: number }
const long = (legs: readonly Leg[]) => legs.reduce((sum, l) => sum + Math.abs(l.to - l.from), 0);
const shorter = (a: Leg[], b: Leg[]) => (long(b) < long(a) ? b : a);

function straight(net: RoadNet, { road, s }: Stop, to: number): Leg {
  if (road === "bridge") return { road, from: s, to };
  const lap = net.loop.length, ahead = (((to - s) % lap) + lap) % lap;
  return { road, from: s, to: s + (ahead > lap / 2 ? ahead - lap : ahead) };
}

const joints = new WeakMap<RoadNet, readonly { bridge: number; loop: number }[]>();
/** Where the bridge road meets the loop. */
function endsOf(net: RoadNet) {
  let ends = joints.get(net);
  if (!ends) {
    const { samples } = net.bridge;
    joints.set(net, (ends = [samples[0], samples[samples.length - 1]].map(({ pos, s }) => ({ bridge: s, loop: net.nearestOn("loop", pos.x, pos.z).s }))));
  }
  return ends;
}

/** The shortest way by road. */
function way(net: RoadNet, a: Stop, b: Stop): Leg[] {
  const ends = endsOf(net), [p, q] = ends, across = (from: number, to: number): Leg => ({ road: "bridge", from, to });
  const loop = (from: number, to: number) => straight(net, { road: "loop", s: from }, to);
  if (a.road === "loop" && b.road === "loop") return [[p, q], [q, p]].reduce((best, [i, o]) => shorter(best, [loop(a.s, i.loop), across(i.bridge, o.bridge), loop(o.loop, b.s)]), [loop(a.s, b.s)]);
  if (a.road === "bridge" && b.road === "bridge") return [[p, q], [q, p]].reduce((best, [o, i]) => shorter(best, [across(a.s, o.bridge), loop(o.loop, i.loop), across(i.bridge, b.s)]), [across(a.s, b.s)]);
  // One on each road: by either end of the bridge.
  const by = ends.map((e) => (a.road === "loop" ? [...way(net, a, { road: "loop", s: e.loop }), across(e.bridge, b.s)] : [across(a.s, e.bridge), ...way(net, { road: "loop", s: e.loop }, b)]));
  return shorter(by[0], by[1]);
}

export const roadDistance = (net: RoadNet, a: Stop, b: Stop) => long(way(net, a, b));

/** The spot `ahead` metres along the shortest way from here, or the address itself once it is that near. */
export function wayTo(net: RoadNet, at: { x: number; z: number }, goal: Address, ahead: number): { x: number; z: number } {
  let left = ahead;
  for (const { road, from, to } of way(net, net.nearest(at.x, at.z), goal)) {
    const run = Math.abs(to - from);
    if (run >= left) return pointAt(net[road], from + Math.sign(to - from) * left).pos;
    left -= run;
  }
  return goal;
}

/** The best order in which to visit the stops from the post tower, and its length. */
export function tourOf(net: RoadNet, stops: readonly Stop[]): { order: number[]; length: number } {
  const between = stops.map((a) => stops.map((b) => roadDistance(net, a, b))), first = stops.map((s) => roadDistance(net, POST_POSE, s));
  let best = { order: [] as number[], length: Infinity };
  const visit = (order: number[], length: number) => {
    if (length >= best.length) return;
    if (order.length === stops.length) return void (best = { order, length });
    for (let i = 0; i < stops.length; i++) if (!order.includes(i)) visit([...order, i], length + (order.length ? between[order[order.length - 1]][i] : first[i]));
  };
  visit([], 0);
  return best;
}

/** How far it is when the nearest address is always taken next. */
export function greedyOf(net: RoadNet, stops: readonly Stop[]): number {
  const left = [...stops];
  let at: Stop = POST_POSE, length = 0;
  while (left.length) {
    const far = left.map((s) => roadDistance(net, at, s)), i = far.indexOf(Math.min(...far));
    length += far[i];
    [at] = left.splice(i, 1);
  }
  return length;
}

const APART = 45, DETOUR = 1.12, DRAWS = 200;
/** Riding speed the limit is based on, seconds for each stop, and the part added on top. */
const PACE = { speed: 17, stop: 1.6, spare: 1.25 };

/** Five addresses whose best order takes a moment's thought. */
export function roundOf(net: RoadNet, all: readonly Address[], seed: number): Round {
  const r = mulberry32(seed);
  let stops: Address[] = [], length = 0;
  for (let n = 0; n < DRAWS; n++) {
    const pool = [...all];
    stops = [];
    while (stops.length < PARCELS && pool.length) {
      const [a] = pool.splice(Math.floor(r() * pool.length), 1);
      if ([POST_POSE, ...stops].every((b) => roadDistance(net, a, b) > APART)) stops.push(a);
    }
    length = tourOf(net, stops).length;
    if (stops.length === PARCELS && greedyOf(net, stops) > length * DETOUR) break;
  }
  return { stops, limit: Math.round((length / PACE.speed + PARCELS * PACE.stop) * PACE.spare) };
}
