import type { Circle, Vec2 } from "../geometry";

/** Where the visitor has dragged the camera, relative to its usual place behind the rider. Mutable. */
export interface Orbit {
  /** Radians around the rider, within half a turn either way; 0 is behind. */
  yaw: number;
  tilt: number;
  held: boolean;
  /** Seconds since the last touch. */
  idle: number;
}

const PER_PIXEL = 0.006, TILT = { lo: -0.3, hi: 1 };
const RIDING = 2, PATIENCE = 1.5, RETURN_RATE = 1.8;

export const createOrbit = (): Orbit => ({ yaw: 0, tilt: 0, held: false, idle: 0 });

export function drag(o: Orbit, dx: number, dy: number) {
  const yaw = o.yaw - dx * PER_PIXEL;
  o.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  o.tilt = Math.min(TILT.hi, Math.max(TILT.lo, o.tilt + dy * PER_PIXEL));
  o.idle = 0;
}

/** A parked rider can be looked at for as long as you like; a moving one needs to see the road again. */
export function settle(o: Orbit, dt: number, v: number) {
  if (o.held || Math.abs(v) < RIDING) {
    o.idle = 0;
    return;
  }
  o.idle += dt;
  if (o.idle < PATIENCE) return;
  const keep = Math.exp(-dt * RETURN_RATE);
  o.yaw *= keep;
  o.tilt *= keep;
}

/** Offsets from the rider: `side` to the left, `back` behind, and how far `ahead` of the rider to look. */
export function cameraSpot({ yaw }: Orbit, distance: number, ahead: number) {
  return { side: distance * Math.sin(yaw), back: distance * Math.cos(yaw), ahead: (ahead * (1 + Math.cos(yaw))) / 2 };
}

/** Room the camera needs around a trunk or a wall, so leaves and eaves don't fill the view. */
const BREATHING = 1.7, CLOSEST = 0.35;

/** How much of the way from the rider to the camera's spot is free: 1 is all of it. */
export function roomBehind(rider: Vec2, spot: Vec2, solid: readonly Circle[]): number {
  const near = solid.filter((c) => Math.abs(c.x - rider.x) < 18 && Math.abs(c.z - rider.z) < 18);
  // Riding close along a wall or past a tree, the camera may pass it just as closely; only what is behind counts.
  const gap = near.reduce((least, c) => Math.min(least, Math.hypot(c.x - rider.x, c.z - rider.z) - c.r), Infinity);
  const breathing = Math.min(BREATHING, Math.max(0, gap * 0.8));
  let room = 1;
  for (const c of near) {
    for (let t = CLOSEST; t < room; t += 0.05) {
      if (Math.hypot(rider.x + (spot.x - rider.x) * t - c.x, rider.z + (spot.z - rider.z) * t - c.z) < c.r + breathing) room = Math.max(CLOSEST, t - 0.05);
    }
  }
  return room;
}

/** How far aside the view swings in a talk, and from how far back it looks. */
const ASIDE = 0.6, TALK_BACK = 3.4;
/** Which way to look past the visitor in a talk, so that the other one is seen beside them: on the side with more room. */
export function talkHeading(me: Vec2, other: Vec2, solid: readonly Circle[]): number {
  const to = Math.atan2(other.x - me.x, other.z - me.z);
  const room = (h: number) => roomBehind(me, { x: me.x - Math.sin(h) * TALK_BACK, z: me.z - Math.cos(h) * TALK_BACK }, solid);
  return room(to - ASIDE) > room(to + ASIDE) ? to - ASIDE : to + ASIDE;
}
