import type { Circle } from "../../geometry";
import type { Layout } from "../layout";
import type { RoadNet } from "../net";
import { rampBetween } from "../ramps";
import { off, roomBeside } from "./verge";

export const TRAINS = 4;
/** `gap` between the middles of two cars, `axle` from a car's middle to its wheels, `half` of its width. */
export const CAR = { count: 3, gap: 2.75, axle: 0.72, half: 0.7, wheel: 0.28 } as const;
/** Mutable on purpose, like the ride it belongs to. */
export interface Train {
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

const CRUISE = 4.8, LANE = 3, STEP = 0.5, TRAIL = 24;
/** Sideways per metre, at most; it takes this long to get from lane to lane. */
const SLANT = 0.2, EASE = 4;
/** A rider this far ahead or nearer, and this near to its track, stops the train. */
const SEES = 8.5, CLEARANCE = 1.75, RINGS = 1.2, PATIENCE = 3.2, ROUND = 9;
const LENGTH = CAR.gap * (CAR.count - 1) + 1.5, BEHIND = LENGTH + 6;
/** Tracks to choose from, the usual one first. A ramp keeps this much to each side of its middle. */
const TRACKS = [LANE, 0.4, -0.8, 4.9, -3.2, -4.9], RAMP_KEEPS = 2.95;

export const createTrains = (net: RoadNet): Train[] =>
  Array.from({ length: TRAINS }, (_, i) => ({ s: 70 + (i * net.loop.length) / TRAINS, side: LANE, v: CRUISE, trail: Array(TRAIL).fill(LANE), since: 0, held: 0, round: 0, rang: false }));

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
  return Array.from({ length: CAR.count }, (_, i) => {
    const back = i * CAR.gap, a = off(net, t.s - back, sideAt(t, back)), b = off(net, t.s - back - 2 * CAR.axle, sideAt(t, back + 2 * CAR.axle));
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, turn: Math.atan2(dx, dz), pitch: -Math.atan2(dy, Math.hypot(dx, dz)) };
  });
}

export const solidsOf = (net: RoadNet, t: Train): Circle[] =>
  carsOf(net, t).flatMap((c) => [-0.7, 0.7].map((d) => ({ x: c.x + Math.sin(c.turn) * d, z: c.z + Math.cos(c.turn) * d, r: 0.72 })));

/** Moves the trains around whoever and whatever is on the road; `away` while a game wants them to stand still. Tells whether one rang. */
export function stepTrains(net: RoadNet, trains: readonly Train[], bike: Obstacle | readonly Obstacle[], dt: number, away: boolean): boolean {
  if (away) return false;
  const lap = net.loop.length, all = [bike].flat().map((o) => net.nearestOn("loop", o.x, o.z));
  let rang = false;
  for (const t of trains) {
    // From -lap/2 to lap/2, positive ahead of the engine.
    const aheadOf = (s: number) => ((((s - t.s + lap / 2) % lap) + lap) % lap) - lap / 2;
    const close = all.filter((on) => aheadOf(on.s) > -LENGTH && aheadOf(on.s) < 30 && Math.abs(on.lateral) < 8), near = close.length > 0;
    const blocked = close.some((on) => aheadOf(on.s) > 0 && aheadOf(on.s) < SEES && Math.abs(on.lateral - t.side) < CLEARANCE);
    t.held = blocked ? t.held + dt : 0;
    if (!blocked) t.rang = false;
    else if (t.held > RINGS && !t.rang) rang = t.rang = true;
    if (t.held > PATIENCE) t.round = ROUND;
    t.round = near && t.round > 0 ? Math.max(0.01, t.round - dt) : 0;

    const ramp = rampBetween(t.s - 4, t.s + 26);
    const free = TRACKS.filter((side) => ramp === null || Math.abs(side - ramp) > RAMP_KEEPS);
    const want = (t.round > 0 && free.filter((side) => close.every((on) => Math.abs(side - on.lateral) > CLEARANCE + 0.25)).sort((a, b) => Math.abs(a - t.side) - Math.abs(b - t.side))[0]) || free[0];

    const queue = trains.some((o) => {
      const gap = (((o.s - t.s) % lap) + lap) % lap;
      return o !== t && gap < BEHIND + 6;
    });
    // While going round it creeps, turning more sharply than at speed.
    const swerving = t.round > 0 && blocked, pace = queue || (blocked && !swerving) ? 0 : swerving ? 0.9 : t.round > 0 ? 2.4 : CRUISE;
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

const SIDING = 7.2;
const sidings = new WeakMap<Layout, number[]>();
/** Where along the loop a whole train has room beside the road. */
function sidingsOf(net: RoadNet, layout: Layout) {
  let list = sidings.get(layout);
  if (!list) {
    const room = roomBeside(net, layout, SIDING, 1), n = room.length;
    sidings.set(layout, (list = room.flatMap((_, s) => (Array.from({ length: Math.ceil(LENGTH) + 3 }, (_, k) => room[(s + 2 - k + n) % n]).every(Boolean) ? [s] : []))));
  }
  return list;
}

/** Puts each train on the siding nearest to where it is. */
export function park(net: RoadNet, layout: Layout, trains: readonly Train[]) {
  const lap = net.loop.length, taken: number[] = [], apart = (a: number, b: number) => Math.abs(((((a - b + lap / 2) % lap) + lap) % lap) - lap / 2);
  for (const t of trains) {
    const best = sidingsOf(net, layout).filter((s) => taken.every((o) => apart(s, o) > BEHIND + 8)).reduce((a, b) => (apart(b, t.s) < apart(a, t.s) ? b : a));
    taken.push(best);
    Object.assign(t, { s: best, side: SIDING, v: 0, trail: Array(TRAIL).fill(SIDING), since: 0, held: 0, round: 0, rang: false });
  }
}
