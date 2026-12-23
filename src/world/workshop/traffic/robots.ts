import type { Circle } from "../../geometry";
import { rideHeight } from "../island";
import type { Layout } from "../layout";
import { AREAS, type RoadNet } from "../net";
import { off, roomBeside } from "./verge";

interface Spot { x: number; z: number }
/** Mutable on purpose, like the ride it belongs to. */
export interface Robot {
  /** Its beat, a point every half metre. */
  path: readonly { x: number; y: number; z: number }[];
  /** Metres along the beat, and which way it goes. */
  at: number; way: 1 | -1; v: number; turn: number;
  /** Seconds before it goes on. */
  pause: number;
  /** Seconds left of greeting the rider, and how far its lantern is turned from straight ahead. */
  greet: number; look: number;
}

export const ROBOT = { r: 0.45, wheel: 0.11 } as const;
const VERGE = -7.35, POINT = 0.5, REACH = 42, LONGEST = 30, PACE = 1.1, SHY = 3.2, REST = 2.2, TURNS = 2.4, HEARS = 18, GREETS = 2.6;

/** The stretch of road nearest to the area with room beside it. */
function beat(net: RoadNet, room: readonly boolean[], s: number) {
  const n = room.length, runs: { from: number; to: number }[] = [];
  for (let k = -REACH; k <= REACH; k++) {
    const run = runs[runs.length - 1];
    if (!room[(Math.round(s) + k + n) % n]) continue;
    if (run && run.to === k - 1) run.to = k;
    else runs.push({ from: k, to: k });
  }
  const long = Math.max(...runs.map((r) => r.to - r.from)), best = runs.filter((r) => r.to - r.from >= Math.min(long, 14)).reduce((a, b) => (Math.abs(b.from + b.to) < Math.abs(a.from + a.to) ? b : a));
  const mid = Math.min(best.to - LONGEST / 2, Math.max(best.from + LONGEST / 2, 0)), from = Math.max(best.from, mid - LONGEST / 2), to = Math.min(best.to, mid + LONGEST / 2);
  return Array.from({ length: Math.floor((to - from) / POINT) + 1 }, (_, i) => {
    const { x, z } = off(net, Math.round(s) + from + i * POINT, VERGE);
    return { x, y: rideHeight(net, x, z), z };
  });
}

export function createRobots(net: RoadNet, layout: Layout): Robot[] {
  const room = roomBeside(net, layout, VERGE, ROBOT.r + 0.15);
  return AREAS.map((a, i) => {
    const path = beat(net, room, net.nearestOn("loop", a.x, a.z).s), way = i % 2 ? -1 : 1, r: Robot = { path, at: (path.length - 1) * POINT * 0.4, way, v: 0, turn: 0, pause: 0, greet: 0, look: 0 };
    r.turn = heading(r);
    return r;
  });
}

function between({ path, at }: Robot) {
  const i = Math.min(path.length - 2, Math.floor(at / POINT));
  return { a: path[i], b: path[i + 1], t: at / POINT - i };
}
function heading(r: Robot) {
  const { a, b } = between(r);
  return Math.atan2((b.x - a.x) * r.way, (b.z - a.z) * r.way);
}
const short = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (from: number, to: number, most: number) => from + Math.min(most, Math.max(-most, short(to - from)));

export function robotAt(r: Robot) {
  const { a, b, t } = between(r);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, turn: r.turn, pitch: (-Math.atan((b.y - a.y) / POINT)) * r.way };
}
export const robotSolid = (r: Robot): Circle => ({ ...spot(robotAt(r)), r: ROBOT.r });
const spot = ({ x, z }: Spot) => ({ x, z });

export function stepRobots(robots: readonly Robot[], bike: Spot, dt: number) {
  for (const r of robots) {
    const p = robotAt(r), dx = bike.x - p.x, dz = bike.z - p.z, near = Math.hypot(dx, dz) < SHY, want = heading(r), facing = Math.abs(short(want - r.turn)) < 0.06;
    r.greet = Math.max(0, r.greet - dt);
    r.pause = Math.max(0, r.pause - dt);
    r.look = toward(r.look, r.greet > 0 ? short(Math.atan2(dx, dz) - r.turn) : 0, 4 * dt);
    const stop = near || r.greet > 0 || r.pause > 0;
    // It turns on the spot at each end, once it has rested.
    if (!stop) r.turn = facing ? want : toward(r.turn, want, TURNS * dt);
    const pace = stop || !facing ? 0 : PACE;
    r.v += (pace - r.v) * Math.min(1, dt * 5);
    const end = (r.path.length - 1) * POINT, next = r.at + r.v * r.way * dt;
    r.at = Math.min(end, Math.max(0, next));
    if (r.way > 0 ? next >= end : next <= 0) Object.assign(r, { way: -r.way, v: 0, pause: REST });
  }
}

/** The rider's bell. */
export function hail(robots: readonly Robot[], bike: Spot) {
  for (const r of robots) {
    const p = robotAt(r);
    if (Math.hypot(p.x - bike.x, p.z - bike.z) < HEARS) r.greet = GREETS;
  }
}
