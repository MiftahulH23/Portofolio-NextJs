import type { BikeState } from "../../bike";
import { createNet } from "../net";
import { rampAt } from "../ramps";
import { pointAt } from "../road";
import { COURSE, START_LINE } from "./course";

export interface Spot { x: number; z: number }

/** Metres between the points of a line. */
export const STEP = 3;
interface Mid extends Spot { nx: number; nz: number; free: number; /** How far to the left a ramp's deck lies here. */ ramp: number | null }

let known: Mid[] | null = null;
/** The middle of the way round, with how far it may be left to each side. */
export function middle(): readonly Mid[] {
  if (known) return known;
  const net = createNet(), out: Mid[] = [], lap = net.loop.length;
  const add = (id: "loop" | "bridge", s: number, free: number) => {
    const { pos, tan } = pointAt(net[id], s), l = Math.hypot(tan.x, tan.z);
    out.push({ x: pos.x, z: pos.z, nx: tan.z / l, nz: -tan.x / l, free, ramp: id === "loop" && s < lap ? rampAt(s) : null });
  };
  const turnOff = lap + net.nearestOn("loop", net.bridge.samples[0].pos.x, net.bridge.samples[0].pos.z).s;
  for (let s = START_LINE.s; s < turnOff - 6; s += STEP) add("loop", s, 5);
  for (let s = 8; s < net.bridge.length; s += STEP) add("bridge", s, 3.6);
  return (known = out);
}

/** The middle of the road, pulled straight as far as `wide` (0 to 1) of the room beside it allows, and over the ramps if wanted. */
export function racingLine(wide: number, ramps = false): Spot[] {
  const mid = middle(), side = mid.map((m) => (ramps && m.ramp) || 0), at = (i: number) => ({ x: mid[i].x + mid[i].nx * side[i], z: mid[i].z + mid[i].nz * side[i] });
  for (let n = 0; n < 400 && (wide || ramps); n++) for (let i = 1; i < mid.length - 1; i++) {
    const c = mid[i];
    if (ramps && c.ramp !== null) continue;
    const a = at(i - 1), b = at(i + 1), most = c.free * Math.max(wide, ramps ? 0.6 : 0);
    side[i] = Math.min(most, Math.max(-most, ((a.x + b.x) / 2 - c.x) * c.nx + ((a.z + b.z) / 2 - c.z) * c.nz));
  }
  return mid.map((_, i) => at(i));
}

const far = (p: Spot, q: Spot) => Math.hypot(p.x - q.x, p.z - q.z);
/** The point of the line nearest to the bike, looking only a little way ahead of the last one. */
export function follow(line: readonly Spot[], from: number, at: Spot, ahead = 12): number {
  let best = from;
  for (let i = from + 1; i < Math.min(line.length, from + ahead); i++) if (far(line[i], at) < far(line[best], at)) best = i;
  return best;
}

let gates: number[] | null = null;
/** Which point of the way round each arch stands at. */
export function gatePoints(): readonly number[] {
  if (gates) return gates;
  let i = 0;
  return (gates = COURSE.map((g) => (i = follow(middle(), i, g, 60))));
}

/** The keys that keep a bike on its line. `aside` moves the aim to the left, in metres. */
export function steerAlong(line: readonly Spot[], near: number, { x, z, heading, v }: BikeState, aside = 0) {
  const i = Math.min(line.length - 1, near + Math.ceil((5 + v * 0.45) / STEP)), m = middle()[i], aim = { x: line[i].x + m.nx * aside, z: line[i].z + m.nz * aside };
  const want = Math.atan2(aim.x - x, aim.z - z) - heading, turn = Math.atan2(Math.sin(want), Math.cos(want));
  return { brake: Math.abs(turn) > 0.55 && v > 14, left: turn > 0.03, right: turn < -0.03 };
}
