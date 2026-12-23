import type { BikeInput } from "../../bike";
import { createLayout, type Layout } from "../layout";
import { createNet } from "../net";
import { createRide, type RideState, stepRide } from "../ride";
import type { Best } from "./best";
import { COURSE, START_POSE } from "./course";
import { follow, type Spot, steerAlong } from "./line";
import { allowed, type Race, startRace, stepRace } from "./race";

/** A computer rider alone on the course, for the tests: it shows that the course can be ridden, and how fast. */
export function ride(line: readonly Spot[], best: Best, sprints: (r: { energy: number; next: number }) => boolean, layout: Layout = createLayout(createNet())) {
  const { net, state } = createRide(), dt = 1 / 60;
  let s: RideState = { ...state, bike: { ...state.bike, ...START_POSE } }, race: Race | null = startRace(), near = 0;
  for (let i = 0; i < 240 / dt && race && race.phase !== "over"; i++) {
    near = follow(line, near, s.bike);
    const keys: BikeInput = { gas: true, ...steerAlong(line, near, s.bike), boost: race.phase === "running" && sprints(race) }, input = allowed(race, keys);
    s = stepRide(net, layout.obstacles, s, input, dt, true, true);
    race = stepRace(race, { x: s.bike.x, y: s.y, z: s.bike.z, heading: s.bike.heading, air: s.air, sprinting: input.boost && input.gas, ahead: 0 }, dt, best);
  }
  return { race, stuck: race?.phase === "running" ? COURSE[race.next] : null };
}
