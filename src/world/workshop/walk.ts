import { BIKE, type BikeInput, type BikeState, forward } from "../bike";
import { BIKE_RADIUS, resolveCollisions } from "../collision";
import type { Vec2 } from "../geometry";
import { strideRate } from "./gait";
import { rideHeight } from "./island";
import type { RoadNet } from "./net";
import { rampHeight } from "./ramps";
import { dryLand, type Obstacles } from "./ride";

/** The visitor on foot. `phase` counts strides, for the legs. */
export interface Walker { x: number; y: number; z: number; heading: number; v: number; phase: number }

export const WALKER_RADIUS = 0.35;
const WALK = 2.2, RUN = 5, BACK = 1.3, TURN = 2.7, QUICK = 9, CLIMB = 6;
const ANYWHERE = { lo: -1e6, hi: 1e6 };

const clear = ({ rects, circles }: Obstacles, { x, z }: Vec2, r: number) =>
  circles.every((c) => Math.hypot(c.x - x, c.z - z) >= c.r + r - 1e-6) && rects.every((b) => x <= b.x0 - r || x >= b.x1 + r || z <= b.z0 - r || z >= b.z1 + r);
const near = (a: Vec2, b: Vec2, most: number) => Math.hypot(a.x - b.x, a.z - b.z) < most;

/** Where a step from one spot to another ends: beside whatever is in the way, on dry land, or not taken at all. */
function reach(net: RoadNet, obstacles: Obstacles, from: Vec2, to: Vec2): Vec2 {
  let at = to;
  for (let i = 0; i < 4; i++) {
    const { x, z } = resolveCollisions(at.x, at.z, obstacles.rects, obstacles.circles, ANYWHERE, WALKER_RADIUS);
    at = dryLand(net, from, { x, z });
    if (clear(obstacles, at, WALKER_RADIUS)) return at;
  }
  // Wedged in: better to stand still, unless something is driving into this very spot.
  return clear(obstacles, from, WALKER_RADIUS) ? from : at;
}

export function stepWalk(net: RoadNet, obstacles: Obstacles, w: Walker, input: BikeInput, rawDt: number): Walker {
  const dt = Math.min(Math.max(rawDt, 0), BIKE.maxDt);
  const want = input.gas === input.brake ? 0 : input.gas ? (input.boost ? RUN : WALK) : -BACK;
  const eased = w.v + (want - w.v) * Math.min(1, dt * QUICK), pace = want === 0 && Math.abs(eased) < 0.08 ? 0 : eased;
  const heading = w.heading + (Number(input.left) - Number(input.right)) * TURN * dt, f = forward(heading);
  const to = { x: w.x + f.x * pace * dt, z: w.z + f.z * pace * dt }, around = { rects: obstacles.rects, circles: obstacles.circles.filter((c) => near(c, w, c.r + 3)) };
  const at = reach(net, around, w, to);
  // Held up by a wall, the legs slow down as well.
  const v = near(at, to, 1e-6) || !dt ? pace : Math.sign(pace) * Math.min(Math.abs(pace), Math.hypot(at.x - w.x, at.z - w.z) / dt);
  const ramp = rampHeight(at.x, at.z), floor = rideHeight(net, at.x, at.z) + ramp, most = CLIMB * dt;
  const y = ramp + rampHeight(w.x, w.z) > 0 ? Math.min(w.y + most, Math.max(w.y - most, floor)) : floor;
  return { ...at, y, heading, v, phase: w.phase + strideRate(v) * dt };
}

/** Free for something this big, and dry, without a wall or a rail on the way there. */
function reachable(net: RoadNet, obstacles: Obstacles, from: Vec2, to: Vec2, r: number) {
  if (!clear(obstacles, to, r) || !near(dryLand(net, from, to), to, 0.01)) return false;
  return [0.25, 0.5, 0.75].every((t) => clear(obstacles, { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }, 0.05));
}

/** Left first, where the stand is, then right, then all around. */
const SIDES = [Math.PI / 2, -Math.PI / 2, ...[1, -1].flatMap((s) => [2, 1.1, 2.6, 0.5].map((a) => s * a)), Math.PI, 0];

/** Where the rider can step off, or null where there is no room. */
export function spotBeside(net: RoadNet, obstacles: Obstacles, bike: BikeState): Vec2 | null {
  for (const far of [0.95, 1.4, 1.9]) {
    for (const side of SIDES) {
      const f = forward(bike.heading + side), to = { x: bike.x + f.x * far, z: bike.z + f.z * far };
      if (reachable(net, obstacles, bike, to, WALKER_RADIUS)) return to;
    }
  }
  return null;
}

/** Where a bike has room next to the walker, or null. */
export function bikeSpotNear(net: RoadNet, obstacles: Obstacles, w: Walker): (Vec2 & { heading: number }) | null {
  for (let far = 0; far <= 7.5; far += 0.5) {
    for (const side of far ? SIDES : [0]) {
      const f = forward(w.heading + side), to = { x: w.x + f.x * far, z: w.z + f.z * far };
      if (reachable(net, obstacles, w, to, BIKE_RADIUS)) return { ...to, heading: w.heading };
    }
  }
  return null;
}
