import { BIKE, createBike, forward, stepBike, type BikeInput, type BikeState } from "../bike";
import type { Circle, Rect, Vec2 } from "../geometry";
import { resolveCollisions } from "../collision";
import { gatePose } from "./gate-motion";
import { BEACH, onBridge, overWater, rideHeight, ROAD_WIDTH_HALF, shoreDistance } from "./island";
import { AREAS, createNet, type RoadNet } from "./net";
import { pointAt } from "./road";
import { overLip, RAMP, rampHeight } from "./ramps";

export interface RideState {
  bike: BikeState;
  y: number;
  /** Rotation about the bike's left-right axis; negative noses up. */
  pitch: number;
  /** What the legs give right now, eased toward what the slope and surface allow. */
  power: number;
  /** How far the wheels are above what is under them; 0 on the ground. */
  air: number;
  /** Speed upward while in the air. */
  rise: number;
  /** 0 shut, 1 fully open. */
  gateOpen: number;
  gateWanted: boolean;
}
export interface Obstacles { rects: readonly Rect[]; circles: readonly Circle[] }

const NET = createNet();
export const MAIN_GATE = (({ x, z }) => {
  const { tan, pos } = NET.nearestOn("loop", x, z);
  return { x: pos.x, y: pos.y, z: pos.z, yaw: Math.atan2(tan.x, tan.z) };
})(AREAS[0]);
/** Far enough back to see the start of the race and the gate behind it whole. */
export const START = (({ pos, tan }) => ({ x: pos.x, z: pos.z, heading: Math.atan2(tan.x, tan.z) }))(pointAt(NET.loop, NET.loop.length - 6));

const GRASS_POWER = 0.6;
/** A fast rider is seen from further off (extra distance per unit of speed), so the doors are clear in time. */
const GATE_FORESIGHT = 0.4;
/** Speed left when pushing straight at the water, a rail or a tree: too slow to matter, enough to steer away. */
const HELD_SPEED = 2.5;
/** Meeting an edge at less than this (sine of the angle) counts as a glancing touch, which turns the bike this fast. */
const GLANCING = 0.8, GUIDE_RATE = 3;
/** Most the rider's power may change per second, so grass and slopes slow the bike without a jolt. */
const POWER_RATE = 0.8;
/** Braking while steering swings the bike round: extra turning, and the share of the brake it keeps from biting. */
const SWING = { rate: 1.7, spared: 0.45, from: 6 };
/** Slower than this a rider rolls over the lip of a ramp. */
const LEAP_SPEED = 7, FLANK_RATE = 9, GRAVITY = 14, LEAP = Math.sin(Math.atan(RAMP.high / RAMP.long));
const HALF_WHEELBASE = 0.62;
const GATE_NEAR = 16, GATE_FAR = 26, GATE_RATE = 1.2, PITCH_RATE = 8;
const SHORE_GAP = 3, RAIL_INSIDE = 5.2, RAIL_OUTSIDE = 6.7, RAIL_EASE = 8;
const HINGE = 6.5, LEAF = 6.4, LEAF_STEP = 0.4;
const ANYWHERE = { lo: -1e6, hi: 1e6 };

/** 0.82 at a 10% climb and 1.13 at a 10% descent, which keeps top speed within -20% and +15%. */
export const gradePower = (g: number) => (g > 0 ? 1 - 1.8 * Math.min(g, 0.1) : 1 + 1.3 * Math.min(-g, 0.1));

export function createRide(): { net: RoadNet; state: RideState } {
  const { x, z, heading } = START;
  return { net: NET, state: { bike: createBike(x, z, heading), y: rideHeight(NET, x, z), air: 0, rise: 0, pitch: 0, power: 1, gateOpen: 0, gateWanted: false } };
}

const gateForward = forward(MAIN_GATE.yaw);
/** A spot measured from the gate: `across` to its left, `along` the way it faces. */
const byGate = (across: number, along: number, r: number): Circle => ({
  x: MAIN_GATE.x + gateForward.z * across + gateForward.x * along, z: MAIN_GATE.z - gateForward.x * across + gateForward.z * along, r,
});
export const GATE_POSTS: readonly Circle[] = [-7.2, 7.2].map((across) => byGate(across, 0, 0.9));

/** The door leaves where they hang right now. */
function leaves(open: number): Circle[] {
  const { door } = gatePose(open, false), out: Circle[] = [];
  for (const side of [-1, 1]) for (let r = LEAF_STEP; r <= LEAF + 0.01; r += LEAF_STEP) out.push(byGate(side * (HINGE - r * Math.cos(door)), r * Math.sin(door), 0.1));
  return out;
}

/**
 * Puts the bike where something pushed it. Only the part of its speed that went against the push is lost, and a glancing
 * touch turns the bike along the edge, so rails and shores guide a rider rather than stop them.
 */
function pushed(bike: BikeState, x: number, z: number, dt: number): BikeState {
  const px = x - bike.x, pz = z - bike.z, push = Math.hypot(px, pz);
  if (push < 1e-9) return bike;
  const f = forward(bike.heading), into = (f.x * px + f.z * pz) / push, headOn = Math.abs(into), speed = Math.abs(bike.v);
  // How the bike's nose moves against the push as it turns left.
  const swing = (f.z * px - f.x * pz) / push;
  const turn = headOn < GLANCING ? -Math.sign(into * swing) * Math.min(Math.asin(headOn), GUIDE_RATE * dt) : 0;
  return { ...bike, x, z, heading: bike.heading + turn, v: Math.sign(bike.v) * Math.min(speed, Math.max(HELD_SPEED, speed * (1 - 0.65 * headOn))) };
}

/** Moves a spot out of the water, straight up the shore. */
function ashore(net: RoadNet, x: number, z: number) {
  if (onBridge(net, x, z)) return { x, z };
  for (let i = 0; i < 3; i++) {
    const short = SHORE_GAP - shoreDistance(x, z);
    if (short <= 0) break;
    const E = 0.05;
    const gx = (shoreDistance(x + E, z) - shoreDistance(x - E, z)) / (2 * E), gz = (shoreDistance(x, z + E) - shoreDistance(x, z - E)) / (2 * E);
    const g2 = gx * gx + gz * gz || 1;
    x += (gx * short) / g2;
    z += (gz * short) / g2;
  }
  return { x, z };
}

const decks = new WeakMap<RoadNet, { from: number; to: number }>();
/** Where along the bridge road the deck starts and ends. */
function deckOf(net: RoadNet) {
  let deck = decks.get(net);
  if (!deck) {
    const over = net.bridge.samples.filter(({ pos }) => shoreDistance(pos.x, pos.z) < BEACH);
    decks.set(net, (deck = { from: over[0].s, to: over[over.length - 1].s }));
  }
  return deck;
}

/** The bridge's rails hold riders on the deck, and keep those on the beach beside it. */
function railed(net: RoadNet, x: number, z: number, wasOnDeck: boolean) {
  const hit = net.nearestOn("bridge", x, z), off = Math.abs(hit.lateral);
  if (off >= RAIL_OUTSIDE || !overWater(hit)) return { x, z };
  // The rails close in over the first stretch of the deck, so nobody is pushed aside at once.
  const deck = deckOf(net), closed = Math.min(1, Math.max(0, Math.min(hit.s - deck.from, deck.to - hit.s) / RAIL_EASE));
  const at = (limit: number) => ROAD_WIDTH_HALF + (limit - ROAD_WIDTH_HALF) * closed;
  const to = wasOnDeck ? Math.min(off, at(RAIL_INSIDE)) : Math.max(off, at(RAIL_OUTSIDE));
  if (to === off) return { x, z };
  // Straight away from the road's middle, never along it, which would feel like a bump.
  return { x: hit.pos.x + ((x - hit.pos.x) * to) / off, z: hit.pos.z + ((z - hit.pos.z) * to) / off };
}

/** The nearest spot on the island to where a move would end, on the same side of the bridge's rails. */
export function dryLand(net: RoadNet, from: Vec2, { x, z }: Vec2): Vec2 {
  const deck = Math.abs(net.nearestOn("bridge", from.x, from.z).lateral) < ROAD_WIDTH_HALF;
  for (let i = 0; i < 4; i++) ({ x, z } = ashore(net, ...pair(railed(net, x, z, deck))));
  return { x, z };
}
const pair = (p: { x: number; z: number }): [number, number] => [p.x, p.z];

/** Rise per unit from the back wheel to the front one, over what `height` tells. */
function slopeUnder({ x, z, heading }: BikeState, height: (x: number, z: number) => number) {
  const f = forward(heading), at = (d: number) => height(x + f.x * d, z + f.z * d);
  return (at(HALF_WHEELBASE) - at(-HALF_WHEELBASE)) / (2 * HALF_WHEELBASE);
}

function swing(bike: BikeState, input: BikeInput, dt: number): BikeState {
  if (!input.brake || bike.v < SWING.from || input.left === input.right) return bike;
  return { ...bike, heading: bike.heading + bike.steer * SWING.rate * dt, v: bike.v + BIKE.brake * SWING.spared * dt };
}


/** Everything solid about the main gate, with its doors this far open. */
export const gateSolids = (open: number): Circle[] => [...GATE_POSTS, ...leaves(open)];

/** The main gate opens for whoever comes near at this speed, and always while `hold`. */
export function stepGate(s: Pick<RideState, "gateOpen" | "gateWanted">, at: Vec2, speed: number, hold: boolean, dt: number) {
  const away = Math.hypot(at.x - MAIN_GATE.x, at.z - MAIN_GATE.z), early = Math.abs(speed) * GATE_FORESIGHT;
  const gateWanted = hold || away <= GATE_NEAR + early || (away < GATE_FAR + early && s.gateWanted);
  return { gateWanted, gateOpen: Math.min(1, Math.max(0, s.gateOpen + (gateWanted ? 1 : -1) * GATE_RATE * dt)) };
}

/** `hold` keeps the main gate open, as during a race; `ramps` tells whether the ramps have been put out. */
export function stepRide(net: RoadNet, obstacles: Obstacles, s: RideState, input: BikeInput, rawDt: number, hold = false, ramps = false): RideState {
  const dt = Math.min(Math.max(rawDt, 0), BIKE.maxDt);
  const land = (x: number, z: number) => rideHeight(net, x, z), under = (x: number, z: number) => land(x, z) + (ramps ? rampHeight(x, z) : 0);
  const paved = Math.abs(net.nearest(s.bike.x, s.bike.z).lateral) <= ROAD_WIDTH_HALF;
  const allowed = gradePower(slopeUnder(s.bike, land)) * (paved ? 1 : GRASS_POWER);
  const power = s.power + Math.min(POWER_RATE * dt, Math.max(-POWER_RATE * dt, allowed - s.power));
  let bike = stepBike(s.bike, input, dt, power);
  if (!s.air) bike = swing(bike, input, dt);

  const { gateOpen, gateWanted } = stepGate(s, bike, bike.v, hold, dt);

  const solid = Math.hypot(bike.x - MAIN_GATE.x, bike.z - MAIN_GATE.z) < GATE_NEAR ? [...gateSolids(gateOpen), ...obstacles.circles] : obstacles.circles;
  const c = resolveCollisions(bike.x, bike.z, obstacles.rects, solid, ANYWHERE);
  if (c.hit) bike = pushed(bike, c.x, c.z, dt);
  const kept = dryLand(net, s.bike, bike);
  bike = pushed(bike, kept.x, kept.z, dt);

  const slope = slopeUnder(bike, under), floor = under(bike.x, bike.z);
  // Coming at a ramp from its side or its back, the wheels climb it quickly rather than at once; when it is taken away they come down the same way.
  const onRamp = rampHeight(bike.x, bike.z) + rampHeight(s.bike.x, s.bike.z) > 0, most = FLANK_RATE * dt;
  let y = onRamp ? Math.min(s.y + most, Math.max(s.y - most, floor)) : floor, rise = 0, air = 0;
  if (s.air || (ramps && bike.v > LEAP_SPEED && overLip(s.bike, bike))) {
    const up = s.air ? s.rise : bike.v * (LEAP + slopeUnder(bike, land));
    rise = up - GRAVITY * dt;
    y = s.y + ((up + rise) / 2) * dt;
    if (y <= floor) [y, rise] = [floor, 0];
    air = y - floor;
  }
  const nose = -Math.atan(air ? (0.6 * rise) / Math.max(6, bike.v) : slope);
  return { bike, y, air, rise, pitch: s.pitch + (nose - s.pitch) * Math.min(1, dt * PITCH_RATE), power, gateOpen, gateWanted };
}
