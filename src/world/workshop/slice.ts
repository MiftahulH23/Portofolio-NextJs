import { BIKE, createBike, forward, stepBike, type BikeInput, type BikeState } from "../bike";
import type { Circle } from "../city";
import { resolveCollisions } from "../collision";
import { createRoad, nearestOnRoad, type RoadPath, type Vec3 } from "./road";
import { heightAt, ROAD_WIDTH_HALF } from "./terrain";

/** The stage 1 stretch: flat through the main gate, then a winding climb to a lookout. */
export const SLICE_POINTS: readonly Vec3[] = [
  { x: 0, y: 0, z: -12 }, { x: 0, y: 0, z: 20 }, { x: 8, y: 0.8, z: 48 }, { x: 26, y: 2.6, z: 72 },
  { x: 50, y: 4.6, z: 88 }, { x: 78, y: 6, z: 96 }, { x: 108, y: 6, z: 100 },
];
export const SLICE_START = { x: 0, z: 0, heading: 0 } as const;
export const SLICE_GATE = { x: 0, z: 20 } as const;
export const GATE_POSTS: readonly Circle[] = [-7.2, 7.2].map((x) => ({ x, z: SLICE_GATE.z, r: 0.9 }));

const MAX_LATERAL = 14, END_MARGIN = 2, GRASS_POWER = 0.6;
/** A fast rider is seen from further off (extra distance per unit of speed), so the doors are clear in time. */
const GATE_FORESIGHT = 0.4;
/** Speed left when pushing straight at the edge: too slow to matter, enough to steer away. */
const HELD_SPEED = 2.5;
/** Most the rider's power may change per second, so grass and slopes slow the bike without a jolt. */
const POWER_RATE = 0.8;
const HALF_WHEELBASE = 0.62;
const GATE_NEAR = 16, GATE_FAR = 26, GATE_RATE = 1.2, PITCH_RATE = 8;
const ANYWHERE = { lo: -1e6, hi: 1e6 };

export interface SliceState {
  bike: BikeState;
  y: number;
  /** Rotation about the bike's left-right axis; negative noses up. */
  pitch: number;
  /** 0 shut, 1 fully open. */
  gateOpen: number;
  gateWanted: boolean;
  /** What the legs give right now, eased toward what the slope and surface allow. */
  power: number;
}

/** 0.82 at a 10% climb and 1.13 at a 10% descent, which keeps top speed within -20% and +15%. */
export const gradePower = (g: number) => (g > 0 ? 1 - 1.8 * Math.min(g, 0.1) : 1 + 1.3 * Math.min(-g, 0.1));

export function createSlice(): { road: RoadPath; state: SliceState } {
  const road = createRoad(SLICE_POINTS);
  const { x, z, heading } = SLICE_START;
  return { road, state: { bike: createBike(x, z, heading), y: heightAt(road, x, z), pitch: 0, gateOpen: 0, gateWanted: false, power: 1 } };
}

/** Keeps the bike on this stretch. Only the part of its speed that points outward is lost, so it slides along the side. */
function holdInside(road: RoadPath, bike: BikeState): BikeState {
  const hit = nearestOnRoad(road, bike.x, bike.z);
  const left = { x: hit.tan.z, z: -hit.tan.x };
  const s = Math.min(road.length - END_MARGIN, Math.max(END_MARGIN, hit.s));
  const offset = (bike.x - hit.pos.x) * left.x + (bike.z - hit.pos.z) * left.z;
  const lateral = Math.min(MAX_LATERAL, Math.max(-MAX_LATERAL, offset));
  if (s === hit.s && lateral === offset) return bike;
  const x = hit.pos.x + hit.tan.x * (s - hit.s) + left.x * lateral;
  const z = hit.pos.z + hit.tan.z * (s - hit.s) + left.z * lateral;
  const push = Math.hypot(x - bike.x, z - bike.z) || 1;
  const f = forward(bike.heading);
  const headOn = Math.abs((f.x * (x - bike.x) + f.z * (z - bike.z)) / push);
  const speed = Math.abs(bike.v);
  return { ...bike, x, z, v: Math.sign(bike.v) * Math.min(speed, Math.max(HELD_SPEED, speed * (1 - 0.65 * headOn))) };
}

/** Rise per unit from the back wheel to the front one, on the road or off it. */
function slopeUnder(road: RoadPath, { x, z, heading }: BikeState) {
  const f = forward(heading), at = (d: number) => heightAt(road, x + f.x * d, z + f.z * d);
  return (at(HALF_WHEELBASE) - at(-HALF_WHEELBASE)) / (2 * HALF_WHEELBASE);
}

export function stepSlice(road: RoadPath, s: SliceState, input: BikeInput, rawDt: number): SliceState {
  const dt = Math.min(Math.max(rawDt, 0), BIKE.maxDt);
  const paved = Math.abs(nearestOnRoad(road, s.bike.x, s.bike.z).lateral) <= ROAD_WIDTH_HALF;
  const allowed = gradePower(slopeUnder(road, s.bike)) * (paved ? 1 : GRASS_POWER);
  const power = s.power + Math.min(POWER_RATE * dt, Math.max(-POWER_RATE * dt, allowed - s.power));
  let bike = stepBike(s.bike, input, dt, power);

  const c = resolveCollisions(bike.x, bike.z, [], GATE_POSTS, ANYWHERE);
  if (c.hit) bike = { ...bike, x: c.x, z: c.z, v: bike.v * 0.35 };
  bike = holdInside(road, bike);

  const slope = -Math.atan(slopeUnder(road, bike));
  const away = Math.hypot(bike.x - SLICE_GATE.x, bike.z - SLICE_GATE.z);
  const early = Math.abs(bike.v) * GATE_FORESIGHT;
  const gateWanted = away <= GATE_NEAR + early || (away < GATE_FAR + early && s.gateWanted);
  return {
    bike,
    y: heightAt(road, bike.x, bike.z),
    pitch: s.pitch + (slope - s.pitch) * Math.min(1, dt * PITCH_RATE),
    gateWanted,
    power,
    gateOpen: Math.min(1, Math.max(0, s.gateOpen + (gateWanted ? 1 : -1) * GATE_RATE * dt)),
  };
}
