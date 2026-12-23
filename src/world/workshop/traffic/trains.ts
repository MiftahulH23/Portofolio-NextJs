import type { Circle } from "../../geometry";
import type { Layout } from "../layout";
import type { RoadNet } from "../net";
import { off, roomBeside } from "./verge";

export const TRAINS = 4;
/** `gap` between the middles of two cars, `axle` from a car's middle to its wheels, `half` of its width. */
export const CAR = { count: 3, gap: 2.75, axle: 0.72, half: 0.7, wheel: 0.28 } as const;
export type Kind = "train" | "scooter" | "car";
/** `axle` from the middle to the wheels, `half` of the width, `front` and `tail` from the front axle, which leads the way, to both ends; the solid circles as [forward, radius]. */
export const FORM: Record<Kind, { count: number; axle: number; half: number; front: number; tail: number; cruise: number; wheel: number; solid: readonly (readonly [number, number])[] }> = {
  train: { count: CAR.count, axle: CAR.axle, half: CAR.half, front: 0.5, tail: CAR.gap * (CAR.count - 1) + 1.5, cruise: 4.8, wheel: CAR.wheel, solid: [[-0.7, 0.72], [0.7, 0.72]] },
  scooter: { count: 1, axle: 0.72, half: 0.38, front: 0.35, tail: 1.8, cruise: 5.6, wheel: 0.31, solid: [[-0.6, 0.42], [0, 0.42], [0.6, 0.42]] },
  car: { count: 1, axle: 1.38, half: 1.03, front: 1.03, tail: 3.8, cruise: 5.3, wheel: 0.36, solid: [[-1.42, 1], [0, 1], [1.42, 1]] },
};
/** Anything that drives by itself: a train, or a scooter or car, which is a train without wagons. Mutable on purpose, like the ride it belongs to. */
export interface Train {
  kind: Kind;
  /** How far the engine has come along the loop, never wrapped, and how far to the left of its middle it is. */
  s: number; side: number; v: number;
  /** Where the engine was, sideways, at each past half metre, the latest first. The wagons go the same way. */
  trail: number[];
  /** Distance since the last entry of the trail. */
  since: number;
  /** Seconds a rider has been in the way, and what is left of going round one. */
  held: number; round: number; rang: boolean;
}
export interface Car { x: number; y: number; z: number; turn: number; pitch: number }
export interface Obstacle { x: number; z: number; v: number }

const LANE = 3, STEP = 0.5, TRAIL = 24;
/** Sideways per metre, at most; it takes this long to get from lane to lane. */
const SLANT = 0.2, EASE = 4;
/** A rider this far ahead or nearer, and this near to its track, stops the train. */
const SEES = 8, BESIDE = 1.05, RINGS = 1.2, PATIENCE = 3.2, ROUND = 9;
/** Room left to whoever drives ahead, and how fast the gap is closed. */
const KEEPS = 5, CLOSES = 0.7;
/** The edge of the road for the outer side of anything. */
const EDGE = 5.6;
/** Tracks to choose from, the usual one first. */
const TRACKS = [LANE, 0.4, -0.8, 4.9, -3.2, -4.9];

const starting = (kind: Kind, s: number): Train => ({ kind, s, side: LANE, v: FORM[kind].cruise, trail: Array(TRAIL).fill(LANE), since: 0, held: 0, round: 0, rang: false });
export const createTrains = (net: RoadNet): Train[] => Array.from({ length: TRAINS }, (_, i) => starting("train", 70 + (i * net.loop.length) / TRAINS));
/** The trains first, then the others, each a while behind a train. */
export const createTraffic = (net: RoadNet): Train[] =>
  [...createTrains(net), ...([["scooter", 0.55], ["car", 1.4], ["scooter", 1.7], ["scooter", 2.5], ["car", 3.45], ["car", 2.75]] as const).map(([kind, at]) => starting(kind, 70 + (at * net.loop.length) / TRAINS))];
/** The traffic of the light version. */
export function fewer(all: readonly Train[]): Train[] {
  const most: Record<Kind, number> = { train: TRAINS, scooter: 2, car: 1 };
  return all.filter((t, i) => all.slice(0, i).filter((o) => o.kind === t.kind).length < most[t.kind]);
}

/** How far to the side the train's track was `back` metres behind the engine. */
function sideAt({ side, trail, since }: Train, back: number) {
  if (back <= 0) return side;
  if (back < since) return side + ((trail[0] - side) * back) / since;
  const k = (back - since) / STEP, i = Math.min(TRAIL - 1, Math.floor(k)), j = Math.min(TRAIL - 1, i + 1);
  return trail[i] + (trail[j] - trail[i]) * (k - i);
}

/** Where the engine and its wagons are, each standing on two axles. */
export function carsOf(net: RoadNet, t: Train): Car[] {
  // Measured from the engine's front axle, which leads the way.
  const { count, axle } = FORM[t.kind];
  return Array.from({ length: count }, (_, i) => {
    const back = i * CAR.gap, a = off(net, t.s - back, sideAt(t, back)), b = off(net, t.s - back - 2 * axle, sideAt(t, back + 2 * axle));
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, turn: Math.atan2(dx, dz), pitch: -Math.atan2(dy, Math.hypot(dx, dz)) };
  });
}

export const solidsOf = (net: RoadNet, t: Train): Circle[] =>
  carsOf(net, t).flatMap((c) => FORM[t.kind].solid.map(([d, r]) => ({ x: c.x + Math.sin(c.turn) * d, z: c.z + Math.cos(c.turn) * d, r })));

/** Moves the traffic around whoever and whatever is on the road; `away` while a game wants it to stand still. Tells who rang or honked. */
export function stepTrains(net: RoadNet, trains: readonly Train[], bike: Obstacle | readonly Obstacle[], dt: number, away: boolean): Train | null {
  if (away) return null;
  const lap = net.loop.length, all = [bike].flat().map((o) => net.nearestOn("loop", o.x, o.z));
  let rang: Train | null = null;
  for (const t of trains) {
    const { half, front, tail, cruise } = FORM[t.kind], clearance = half + BESIDE, sees = SEES + front, most = EDGE - half;
    // From -lap/2 to lap/2, positive ahead of the engine.
    const aheadOf = (s: number) => ((((s - t.s + lap / 2) % lap) + lap) % lap) - lap / 2;
    const close = all.filter((on) => aheadOf(on.s) > -tail && aheadOf(on.s) < 30 && Math.abs(on.lateral) < 8), near = close.length > 0;
    const blocked = close.some((on) => aheadOf(on.s) > 0 && aheadOf(on.s) < sees && Math.abs(on.lateral - t.side) < clearance);
    t.held = blocked ? t.held + dt : 0;
    if (!blocked) t.rang = false;
    else if (t.held > RINGS && !t.rang) {
      t.rang = true;
      rang = t;
    }
    if (t.held > PATIENCE) t.round = ROUND;
    t.round = near && t.round > 0 ? Math.max(0.01, t.round - dt) : 0;

    const want = (t.round > 0 && TRACKS.map((side) => Math.max(-most, Math.min(most, side))).filter((side) => close.every((on) => Math.abs(side - on.lateral) > clearance + 0.25)).sort((a, b) => Math.abs(a - t.side) - Math.abs(b - t.side))[0]) || LANE;

    // As fast as whoever is ahead allows.
    const free = Math.min(...trains.map((o) => (o === t ? Infinity : ((((o.s - t.s) % lap) + lap) % lap) - FORM[o.kind].tail - front))), follow = Math.min(cruise, Math.max(0, (free - KEEPS) * CLOSES));
    // While going round it creeps, turning more sharply than at speed.
    const swerving = t.round > 0 && blocked, pace = Math.min(follow, blocked && !swerving ? 0 : swerving ? 0.9 : t.round > 0 ? 2.4 : cruise);
    t.v += (pace - t.v) * Math.min(1, dt * (pace < t.v ? 4 : 1.2));
    const go = t.v * dt, slant = t.round > 0 ? 0.55 : SLANT, to = want - t.side;
    t.side += Math.sign(to) * Math.min(Math.abs(to), go * Math.min(slant, Math.abs(to) / EASE + 0.004));
    t.s += go;
    t.since += go;
    while (t.since >= STEP) {
      t.since -= STEP;
      t.trail.unshift(t.side);
      t.trail.pop();
    }
  }
  return rang;
}

const SIDING = 7.2, BETWEEN = 3;
const sidings = new WeakMap<Layout, Partial<Record<Kind, number[]>>>();
/** Where along the loop a whole one of these has room beside the road. */
function sidingsOf(net: RoadNet, layout: Layout, kind: Kind) {
  const lists = sidings.get(layout) ?? {};
  sidings.set(layout, lists);
  if (!lists[kind]) {
    const { half, tail } = FORM[kind], room = roomBeside(net, layout, SIDING, half + 0.3), n = room.length;
    lists[kind] = room.flatMap((_, s) => (Array.from({ length: Math.ceil(tail) + 3 }, (_, k) => room[(s + 2 - k + n) % n]).every(Boolean) ? [s] : []));
  }
  return lists[kind];
}

/** Puts each of them on the verge, nearest to where it is. */
export function park(net: RoadNet, layout: Layout, trains: readonly Train[]) {
  const lap = net.loop.length, taken: { s: number; kind: Kind }[] = [], apart = (a: number, b: number) => Math.abs(((((a - b + lap / 2) % lap) + lap) % lap) - lap / 2);
  // From the front of the one behind to the tail of the one ahead.
  const clear = (s: number, kind: Kind, o: (typeof taken)[number]) => {
    const ahead = (((o.s - s) % lap) + lap) % lap;
    return ahead > FORM[o.kind].tail + FORM[kind].front + BETWEEN && lap - ahead > FORM[kind].tail + FORM[o.kind].front + BETWEEN;
  };
  for (const t of trains) {
    const best = sidingsOf(net, layout, t.kind).filter((s) => taken.every((o) => clear(s, t.kind, o))).reduce((a, b) => (apart(b, t.s) < apart(a, t.s) ? b : a));
    taken.push({ s: best, kind: t.kind });
    Object.assign(t, { s: best, side: SIDING, v: 0, trail: Array(TRAIL).fill(SIDING), since: 0, held: 0, round: 0, rang: false });
  }
}
