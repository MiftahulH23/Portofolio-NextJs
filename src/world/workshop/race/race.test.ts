// @vitest-environment node
import { expect, test } from "vitest";
import type { BikeInput } from "../../bike";
import { createBest } from "./best";
import { COURSE, crosses, START_LINE } from "./course";
import { ghostAt } from "./ghost";
import { ENERGY } from "./energy";
import { allowed, COUNTDOWN, medalOf, type Race, RESULT_SECONDS, startRace, stepRace, type Tick } from "./race";

const DT = 1 / 60, none = () => createBest(null);
const all: BikeInput = { gas: true, brake: false, left: true, right: false, boost: true };
const still: Tick = { x: START_LINE.x - START_LINE.dx * 4, y: 0, z: START_LINE.z - START_LINE.dz * 4, heading: 0, air: 0, sprinting: false, ahead: 0 };
const wait = (race: Race | null, seconds: number, tick: Partial<Tick> = {}, best = none()) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) race = stepRace(race, { ...still, ...tick }, DT, best);
  return race;
};
const go = () => wait(startRace(), COUNTDOWN + DT);
/** Rides a short way through a gate. */
const through = (race: Race | null, i: number, best = none(), back = false) => {
  const g = COURSE[i], at = (d: number) => ({ ...still, x: g.x + g.dx * d * (back ? -1 : 1), z: g.z + g.dz * d * (back ? -1 : 1) });
  for (const d of [-1, -0.4, 0.2, 0.8]) race = stepRace(race, at(d), DT, best);
  return race;
};
const running = (race: Race | null) => {
  if (race?.phase !== "running") throw new Error(`not running but ${race?.phase}`);
  return race;
};

test("nothing moves until the countdown is over, and only then the clock runs", () => {
  const race = wait(startRace(), COUNTDOWN - 0.1);
  expect(race?.phase).toBe("countdown");
  expect(allowed(race, all)).toEqual({ gas: false, brake: false, left: false, right: false, boost: false });
  const on = running(wait(race, 1.1));
  expect(on.seconds).toBeCloseTo(1, 1);
  expect(allowed(on, all)).toEqual(all);
  expect(allowed(null, all)).toEqual(all);
});

test("a gate counts only in its turn, the right way, and between its posts", () => {
  expect(running(through(go(), 0)).next).toBe(1);
  expect(running(through(go(), 1)).next).toBe(0);
  expect(running(through(go(), 0, none(), true)).next).toBe(0);
  const g = COURSE[0], beside = (side: number, d: number) => ({ x: g.x + g.dz * side + g.dx * d, z: g.z - g.dx * side + g.dz * d });
  expect(crosses(g, beside(g.half - 0.3, -0.3), beside(g.half - 0.3, 0.3))).toBe(true);
  expect(crosses(g, beside(g.half + 0.3, -0.3), beside(g.half + 0.3, 0.3))).toBe(false);
  // Being put somewhere else is not riding.
  expect(crosses(g, beside(0, -30), beside(0, 30))).toBe(false);
});

function finish(best = none(), wasted = 0) {
  let race = wait(go(), wasted, {}, best);
  for (let i = 0; i < COURSE.length; i++) race = through(race, i, best);
  if (race?.phase !== "over") throw new Error("not over");
  return race;
}

test("the last gate ends the race; a first time is the record, a slower one is not", () => {
  const best = none(), first = finish(best, 2);
  expect(first).toMatchObject({ record: true, gap: null, medal: "gold" });
  expect(best.load()!.splits).toHaveLength(COURSE.length);
  const slower = finish(best, 3);
  expect(slower.record).toBe(false);
  expect(slower.gap).toBeCloseTo(1, 1);
  expect(best.load()!.seconds).toBeCloseTo(first.seconds, 5);
  expect(finish(best, 1)).toMatchObject({ record: true });
});

test("the result makes way after a while", () => {
  const over = finish();
  expect(wait(over, RESULT_SECONDS - 0.2)?.phase).toBe("over");
  expect(wait(over, RESULT_SECONDS + 0.2)).toBeNull();
});

test("at each gate the difference to the record is told", () => {
  const best = none();
  finish(best, 5);
  expect(running(through(go(), 0, best)).gap).toBeCloseTo(-5, 1);
  expect(running(through(go(), 0)).gap).toBeNull();
});

test("sprinting empties the legs; they must recover a little before the next sprint", () => {
  let race = running(wait(go(), 1, { sprinting: true }));
  expect(race.energy).toBeCloseTo(1 - 1 / ENERGY.lasts, 1);
  race = running(wait(race, ENERGY.lasts, { sprinting: true }));
  expect(race.spent).toBe(true);
  expect(allowed(race, all)).toEqual({ ...all, boost: false });
  race = running(wait(race, 0.5));
  expect(allowed(race, all).boost).toBe(false);
  race = running(wait(race, ENERGY.spent * ENERGY.again));
  expect(allowed(race, all).boost).toBe(true);
  expect(running(wait(race, 60)).energy).toBe(1);
});

test("a real jump gives some strength back, a hop does not", () => {
  const tired = running(wait(go(), 3, { sprinting: true })), jump = (seconds: number) => {
    const aloft = running(wait(tired, seconds, { air: 1, sprinting: true }));
    return running(wait(aloft, DT, { sprinting: true })).energy - aloft.energy;
  };
  expect(jump(0.6)).toBeGreaterThan(ENERGY.jump * 0.8);
  expect(jump(0.1)).toBeLessThan(0);
});

test("medals go to the first three over the finish", () => {
  expect([1, 2, 3, 4].map(medalOf)).toEqual(["gold", "silver", "bronze", null]);
  let race: Race | null = go();
  for (let i = 0; i < COURSE.length - 1; i++) race = through(race, i);
  const g = COURSE[COURSE.length - 1];
  for (const d of [-0.4, 0.4]) race = stepRace(race, { ...still, x: g.x + g.dx * d, z: g.z + g.dz * d, ahead: 2 }, DT, none());
  expect(race).toMatchObject({ phase: "over", place: 3, medal: "bronze" });
});

test("the ghost rides the record again, smoothly", () => {
  let race: Race | null = go();
  for (let i = 0; i < 120; i++) race = stepRace(race, { ...still, x: 100 + i * 0.1, y: 2, heading: 3 + i * 0.01 }, DT, none());
  const { trail } = running(race), a = ghostAt(trail, 1)!, b = ghostAt(trail, 1.05)!;
  expect(a.y).toBeCloseTo(2);
  expect(b.x - a.x).toBeCloseTo(0.3, 1);
  expect(b.heading).toBeGreaterThan(a.heading);
  expect(ghostAt(trail, 99)).toBeNull();
  expect(ghostAt([], 0)).toBeNull();
});

const shelf = (value: string | null = null) => {
  const kept = { value };
  return { kept, storage: () => ({ getItem: () => kept.value, setItem: (_: string, v: string) => void (kept.value = v) }) };
};

test("the record survives a new visit", () => {
  const { kept, storage } = shelf();
  finish(createBest(storage), 2);
  expect(createBest(storage).load()!.splits).toHaveLength(COURSE.length);
  expect(kept.value!.length).toBeLessThan(20_000);
});

test("damaged or blocked storage counts as no record, and the race still works", () => {
  const good = { seconds: 40, splits: COURSE.map((_, i) => i + 1), trail: [[1, 2, 3, 4]] };
  expect(createBest(shelf(JSON.stringify(good)).storage).load()).toEqual(good);
  const bad = [{ ...good, seconds: -1 }, { ...good, splits: [1] }, { ...good, trail: "no" }, { ...good, trail: [[1, null, 2, 3]] }, null, 7].map((v) => JSON.stringify(v));
  for (const text of ["{", ...bad]) {
    const best = createBest(shelf(text).storage);
    expect(best.load()).toBeNull();
    expect(finish(best).record).toBe(true);
  }
  const blocked = createBest(() => {
    throw new Error("denied");
  });
  finish(blocked, 2);
  expect(blocked.load()!.seconds).toBeGreaterThan(2);
});
