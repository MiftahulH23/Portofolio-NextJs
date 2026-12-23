import type { RoadNet } from "../net";
import { mulberry32 } from "../../random";
import { createRide, type Obstacles, type RideState, stepRide } from "../ride";
import { rideHeight } from "../island";
import type { Best } from "./best";
import { COURSE, START_POSE } from "./course";
import { follow, gatePoints, middle, racingLine, type Spot, steerAlong } from "./line";
import { allowed, type Race, startRace, stepRace } from "./race";

export type LevelKey = "easy" | "medium" | "hard";
/** How somebody rides. They obey the player's rules, so only what they do with them differs. */
interface Skill {
  /** How straight the line is, 0 to 1, and whether it goes over the ramps. */
  wide: number; ramps?: boolean;
  /** Metres they stray from it. */
  stray: number;
  /** Seconds of sprint in every `ROUND`. */
  burst: number;
  /** Seconds in every four without pedalling. */
  ease: number;
}
/** In every level: a sprinter, one with clean bends, and one who likes the ramps. */
export const RIDERS = [{ name: "Bayu", color: 0xc8452f }, { name: "Citra", color: 0x4a78d0 }, { name: "Damar", color: 0xa35fc0 }] as const;
export const LEVELS: Record<LevelKey, readonly [Skill, Skill, Skill]> = {
  easy: [{ wide: 0, stray: 1.6, burst: 1.7, ease: 0.3 }, { wide: 0.3, stray: 1.2, burst: 0, ease: 0.2 }, { wide: 0.1, stray: 1.8, burst: 0.4, ease: 0.4 }],
  medium: [{ wide: 0.1, stray: 0.9, burst: 2.2, ease: 0 }, { wide: 0.4, stray: 0.6, burst: 1.6, ease: 0 }, { wide: 0.3, ramps: true, stray: 0.7, burst: 1.6, ease: 0 }],
  hard: [{ wide: 0.3, stray: 0.2, burst: 3.5, ease: 0 }, { wide: 0.5, stray: 0, burst: 3.3, ease: 0 }, { wide: 0.5, ramps: true, stray: 0, burst: 3.4, ease: 0 }],
};
const ROUND = 12;
/** Metres to the left of the player at the start. */
const GRID = [-3.8, -1.9, 1.9];

export interface Rival {
  name: string; color: number; ride: RideState; race: Race | null; sprinting: boolean;
  /** How far along the course, in points of the way round. */
  along: number;
  /** Seconds the race took, once over the finish. */
  finished: number | null;
  skill: Skill; line: readonly Spot[]; mood: number;
}

export function createRivals(level: LevelKey, seed: number): Rival[] {
  const { net, state } = createRide(), r = mulberry32(seed), { x, z, heading } = START_POSE;
  return LEVELS[level].map((skill, i) => {
    const at = { x: x + Math.cos(heading) * GRID[i], z: z - Math.sin(heading) * GRID[i] };
    return {
      ...RIDERS[i], skill, line: racingLine(skill.wide, skill.ramps), mood: r() * 40, along: 0, finished: null, sprinting: false, race: startRace(),
      ride: { ...state, y: rideHeight(net, at.x, at.z), bike: { ...state.bike, ...at, heading } },
    };
  });
}

const NO_RECORD: Best = { load: () => null, save: () => {} };
/** Nearer than this, a slower bike ahead is passed on its free side. */
const LOOK = 7, ROOM = 1.5;

/** Metres to the left to aim at, to get past whoever is right in front. */
function dodge({ ride: { bike } }: Rival, others: readonly Spot[]) {
  const fx = Math.sin(bike.heading), fz = Math.cos(bike.heading);
  for (const o of others) {
    const dx = o.x - bike.x, dz = o.z - bike.z, ahead = dx * fx + dz * fz, left = dx * fz - dz * fx;
    if (ahead > 0.3 && ahead < LOOK && Math.abs(left) < ROOM) return left > 0 ? -ROOM - 0.6 : ROOM + 0.6;
  }
  return 0;
}

function stepRival(net: RoadNet, obstacles: Obstacles, r: Rival, others: readonly Spot[], dt: number): Rival {
  const { bike } = r.ride, along = follow(r.line, r.along, bike), clock = r.race?.phase === "running" ? r.race.seconds : 0;
  const stray = r.skill.stray * Math.sin(clock * 0.9 + r.mood) * Math.sin(clock * 0.37 + r.mood * 2);
  const done = r.finished !== null;
  const wanted = { gas: !done && (clock + r.mood) % 4 >= r.skill.ease, boost: !done && (clock + r.mood) % ROUND < r.skill.burst, ...steerAlong(r.line, along, bike, stray + dodge(r, others)) };
  // Over the finish they roll to a stop.
  if (done) wanted.brake = bike.v > 1;
  const keys = allowed(r.race, wanted), ride = stepRide(net, obstacles, r.ride, keys, dt, true, true), sprinting = keys.boost && keys.gas && ride.bike.v > 2;
  const race = done ? r.race : stepRace(r.race, { ...ride.bike, y: ride.y, air: ride.air, sprinting, ahead: 0 }, dt, NO_RECORD);
  return { ...r, ride, sprinting, along, race, finished: r.finished ?? (race?.phase === "over" ? race.seconds : null) };
}

export function stepRivals(net: RoadNet, obstacles: Obstacles, rivals: readonly Rival[], player: RideState, dt: number): Rival[] {
  return rivals.map((r) => stepRival(net, obstacles, r, [player, ...rivals.filter((o) => o !== r).map((o) => o.ride)].map((o) => o.bike), dt));
}

/** Two bikes this close touch, unless one is in the air above the other. */
const TOUCH = 0.9, CLEAR = 1.2;
/** Pushes touching bikes apart, half each, and slows the one behind toward the speed of the one ahead. */
export function jostle(rides: readonly RideState[]): RideState[] {
  const out = [...rides];
  for (let i = 0; i < out.length; i++) for (let k = i + 1; k < out.length; k++) {
    const a = out[i], b = out[k], dx = b.bike.x - a.bike.x, dz = b.bike.z - a.bike.z, d = Math.hypot(dx, dz);
    if (d >= TOUCH || Math.abs(a.y - b.y) > CLEAR) continue;
    const [ux, uz] = d > 1e-6 ? [dx / d, dz / d] : [Math.cos(a.bike.heading), -Math.sin(a.bike.heading)], push = (TOUCH - d) / 2;
    const behind = ux * Math.sin(a.bike.heading) + uz * Math.cos(a.bike.heading) > 0;
    const moved = (s: RideState, way: number, limit: number) => ({ ...s, bike: { ...s.bike, x: s.bike.x + ux * push * way, z: s.bike.z + uz * push * way, v: s.bike.v > limit ? s.bike.v + (limit - s.bike.v) * 0.12 : s.bike.v } });
    out[i] = moved(a, -1, behind ? b.bike.v : Infinity);
    out[k] = moved(b, 1, behind ? Infinity : a.bike.v);
  }
  return out;
}

/** How far the player is along the course; an arch that was missed holds them there. */
export const progressOf = (at: Spot, next: number, from: number) => Math.min(follow(middle(), from, at, 40), gatePoints()[Math.min(next, COURSE.length - 1)]);
export const placeOf = (rivals: readonly Rival[], along: number) => 1 + rivals.filter((r) => r.finished !== null || r.along > along).length;
