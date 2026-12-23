// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { BIKE } from "../../bike";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { createNet } from "../net";
import { createRide, type RideState } from "../ride";
import { COURSE, START_POSE } from "./course";
import { createRivals, jostle, LEVELS, type LevelKey, placeOf, progressOf, stepRivals } from "./rivals";

const DT = 1 / 60, net = createNet(), { obstacles } = createLayout(net, machineSolids(en));
const at = (x: number, z: number, v = 0): RideState => {
  const { state } = createRide();
  return { ...state, bike: { ...state.bike, x, z, v } };
};
const parked = at(START_POSE.x, START_POSE.z);

function race(level: LevelKey, seed: number) {
  let rivals = createRivals(level, seed), top = 0, jumps = 0;
  for (let i = 0; i < 90 / DT && rivals.some((r) => r.finished === null); i++) {
    const before = rivals;
    rivals = stepRivals(net, obstacles, rivals, parked, DT);
    rivals.forEach((r, k) => {
      top = Math.max(top, r.ride.bike.v);
      if (r.ride.air && !before[k].ride.air) jumps++;
      if (r.race?.phase === "running" && r.race.spent && r.sprinting) throw new Error("sprints on empty legs");
    });
  }
  return { times: rivals.map((r) => r.finished ?? Infinity), top, jumps };
}

test.each([["easy", 68], ["medium", 63], ["hard", 59]] as const)("%s: the fastest rival needs about %i seconds, and all finish", { timeout: 30_000 }, (level, target) => {
  for (const seed of [1, 2]) {
    const { times, top, jumps } = race(level, seed), sorted = [...times].sort((a, b) => a - b);
    expect(Math.abs(sorted[0] - target), `${times}`).toBeLessThan(1.3);
    expect(sorted[2] - sorted[0], `${times}`).toBeLessThan(6);
    expect(sorted[2]).toBeLessThan(80);
    expect(top).toBeLessThan(BIKE.boostMax);
    if (level === "hard") expect(jumps).toBeGreaterThan(2);
  }
});

test("rivals wait out the countdown beside the player", () => {
  let rivals = createRivals("hard", 1);
  expect(rivals).toHaveLength(3);
  const spots = [START_POSE, ...rivals.map((r) => r.ride.bike)];
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.5)));
  for (let i = 0; i < 2.9 / DT; i++) rivals = stepRivals(net, obstacles, rivals, parked, DT);
  expect(rivals.every((r) => r.ride.bike.v === 0)).toBe(true);
});

test("the place counts who is further along the course, and a missed arch holds the player back", () => {
  const near = (i: number) => {
    let from = 0;
    for (let k = 0; k <= i; k++) from = progressOf(COURSE[k], k + 1, from);
    return from;
  };
  expect(near(3)).toBeGreaterThan(near(2));
  // Past the fourth arch, but the second still has to be ridden through.
  let along = 0;
  for (let i = 0; i <= 3; i++) along = progressOf(COURSE[i], 1, along);
  expect(along).toBeLessThanOrEqual(near(1));
  const rivals = createRivals("easy", 1).map((r, i) => ({ ...r, along: 50 * (i + 1) }));
  expect(placeOf(rivals, 0)).toBe(4);
  expect(placeOf(rivals, 120)).toBe(2);
  expect(placeOf(rivals, 999)).toBe(1);
});

test("bikes that touch are pushed apart and slowed a little, never thrown", () => {
  const a = at(100, 0, 20), b = at(100.4, 0.2, 18), [p, q] = jostle([a, b]);
  expect(Math.hypot(p.bike.x - q.bike.x, p.bike.z - q.bike.z)).toBeGreaterThan(0.85);
  expect(Math.hypot(p.bike.x - a.bike.x, p.bike.z - a.bike.z)).toBeLessThan(0.4);
  expect(p.bike.v).toBeGreaterThan(18);
  // One flies over the other.
  const over = [a, { ...b, y: a.y + 1.6 }];
  expect(jostle(over)).toEqual(over);
  const exactly = jostle([a, a]);
  expect(Number.isFinite(exactly[0].bike.x)).toBe(true);
});

test("every level has three riders with their own colour and name", () => {
  for (const key of Object.keys(LEVELS) as LevelKey[]) {
    const riders = createRivals(key, 1);
    expect(new Set(riders.map((r) => r.color)).size).toBe(3);
    expect(new Set(riders.map((r) => r.name)).size).toBe(3);
  }
});

test("riding shoulder to shoulder for seconds costs neither much speed", () => {
  let pair = [at(100, 0, 20), at(100.5, 0, 20)];
  for (let i = 0; i < 180; i++) pair = jostle(pair.map((s, k) => ({ ...s, bike: { ...s.bike, x: s.bike.x + (k ? -0.03 : 0.03) } })));
  expect(Math.min(...pair.map((s) => s.bike.v))).toBeGreaterThan(19);
});
