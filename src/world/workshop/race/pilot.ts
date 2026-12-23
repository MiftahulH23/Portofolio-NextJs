import type { BikeInput } from "../../bike";
import { createLayout, type Layout } from "../layout";
import { createNet } from "../net";
import { RAMPS } from "../ramps";
import { createRide, type RideState, stepRide } from "../ride";
import { pointAt } from "../road";
import type { Best } from "./best";
import { COURSE, START_LINE, START_POSE } from "./course";
import { allowed, type Race, startRace, stepRace } from "./race";

/** A computer rider for the tests: it shows that the course can be ridden, and how fast. */
interface Spot { x: number; z: number }

const STEP = 3;
/** The middle of the way round, with how far it may be left to each side. */
function middle() {
  const net = createNet(), out: { x: number; z: number; nx: number; nz: number; free: number }[] = [];
  const add = (id: "loop" | "bridge", s: number, free: number) => {
    const { pos, tan } = pointAt(net[id], s), l = Math.hypot(tan.x, tan.z);
    out.push({ x: pos.x, z: pos.z, nx: tan.z / l, nz: -tan.x / l, free });
  };
  const turnOff = net.loop.length + net.nearestOn("loop", net.bridge.samples[0].pos.x, net.bridge.samples[0].pos.z).s;
  for (let s = START_LINE.s; s < turnOff - 6; s += STEP) add("loop", s, 5);
  for (let s = 8; s < net.bridge.length; s += STEP) add("bridge", s, 3.6);
  return out;
}

/** The middle of the road, pulled straight as far as `wide` (0 to 1) of the room beside it allows. */
export function racingLine(wide: number): Spot[] {
  const mid = middle(), side = mid.map(() => 0), at = (i: number) => ({ x: mid[i].x + mid[i].nx * side[i], z: mid[i].z + mid[i].nz * side[i] });
  for (let n = 0; n < 3000 && wide; n++) for (let i = 1; i < mid.length - 1; i++) {
    const a = at(i - 1), b = at(i + 1), c = mid[i], most = c.free * wide;
    side[i] = Math.min(most, Math.max(-most, ((a.x + b.x) / 2 - c.x) * c.nx + ((a.z + b.z) / 2 - c.z) * c.nz));
  }
  return mid.map((_, i) => at(i));
}

export function ride(line: readonly Spot[], best: Best, sprints: (r: { energy: number; next: number }) => boolean, layout: Layout = createLayout(createNet())) {
  const { net, state } = createRide();
  let s: RideState = { ...state, bike: { ...state.bike, ...START_POSE } }, race: Race | null = startRace(), near = 0, jumps = 0, longest = 0;
  const dt = 1 / 60, missed: number[] = [];
  for (let i = 0; i < 240 / dt && race && race.phase !== "over"; i++) {
    const { x, z, heading, v } = s.bike, off = (p: Spot) => Math.hypot(p.x - x, p.z - z);
    while (near < line.length - 1 && off(line[near + 1]) < off(line[near])) near++;
    const aim = line[Math.min(line.length - 1, near + Math.ceil((5 + v * 0.45) / STEP))];
    const want = Math.atan2(aim.x - x, aim.z - z) - heading, turn = Math.atan2(Math.sin(want), Math.cos(want));
    const sharp = Math.abs(turn) > 0.55 && v > 14;
    const keys: BikeInput = { gas: true, brake: sharp, left: turn > 0.03, right: turn < -0.03, boost: race.phase === "running" && sprints(race) };
    const input = allowed(race, keys), was = s;
    s = stepRide(net, layout.obstacles, s, input, dt, true);
    if (was.air && !s.air) jumps++;
    longest = Math.max(longest, s.air);
    race = stepRace(race, { x: s.bike.x, y: s.y, z: s.bike.z, heading: s.bike.heading, air: s.air, sprinting: input.boost && input.gas }, dt, best);
    if (race?.phase === "running" && race.seconds > 200) missed.push(race.next);
  }
  return { race, jumps, highest: longest, stuck: race?.phase === "running" ? COURSE[race.next] : null, ramps: RAMPS.length, at: s.bike };
}
