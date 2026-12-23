// @vitest-environment node
import { expect, test } from "vitest";
import { advanceGame, begin, createReferee, type Game, RESULT_SECONDS, stop, type Tick } from "./game";
import { createRecords } from "./records";

/** Two well-timed presses win; the first half second of each second is the wrong moment. */
const fake = (key: Game["key"] = "sorting"): Game => ({
  key, total: 2, home: { x: 0, z: 0 }, reach: 40,
  start: () => ({ done: 0, missed: 0, clock: 0 }) as never,
  step(s, { pressed, dt }) {
    const t = s as unknown as { done: number; missed: number; clock: number }, clock = t.clock + dt;
    if (!pressed) return { ...t, clock } as never;
    return (clock % 1 > 0.5 ? { ...t, clock, done: t.done + 1 } : { ...t, clock, missed: t.missed + 1 }) as never;
  },
});
const tick = (over: Partial<Tick> = {}): Tick => ({ x: 0, z: 0, v: 0, pressed: false, dt: 1 / 60, ...over });
const wait = (ref: ReturnType<typeof createReferee>, seconds: number, over: Partial<Tick> = {}, records = createRecords(null)) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) ref = advanceGame(ref, tick(over), records);
  return ref;
};

test("a game counts good and bad presses, and ends with a time and a personal best", () => {
  const records = createRecords(null);
  let ref = begin(createReferee(), fake());
  expect(ref.play!.state).toMatchObject({ done: 0, missed: 0 });
  ref = advanceGame(wait(ref, 0.2), tick({ pressed: true }), records);
  expect(ref.play).toMatchObject({ hit: 0, miss: 1, state: { done: 0, missed: 1 } });
  ref = advanceGame(wait(ref, 0.5), tick({ pressed: true }), records);
  expect(ref.play).toMatchObject({ hit: 1, state: { done: 1 } });
  ref = wait(ref, 0.7);
  expect(ref.play).toMatchObject({ hit: 0, miss: 0 });
  ref = advanceGame(wait(ref, 0.35), tick({ pressed: true }), records);
  expect(ref.play).toBeNull();
  expect(ref.result).toMatchObject({ key: "sorting", record: true });
  expect(ref.result!.seconds).toBeCloseTo(1.8, 1);
  expect(records.best("sorting")).toBe(ref.result!.seconds);
});

test("the result stays for a while, then clears", () => {
  let ref: ReturnType<typeof createReferee> = { play: null, result: { key: "race", seconds: 30, best: 30, record: true, left: RESULT_SECONDS } };
  ref = wait(ref, RESULT_SECONDS - 0.2);
  expect(ref.result).not.toBeNull();
  ref = wait(ref, 0.4);
  expect(ref.result).toBeNull();
  expect(advanceGame(ref, tick(), createRecords(null))).toBe(ref);
});

test("riding off, or stopping, ends a game without a result", () => {
  const ref = begin(createReferee(), fake());
  expect(advanceGame(ref, tick({ x: 39 }), createRecords(null)).play).not.toBeNull();
  expect(advanceGame(ref, tick({ x: 41 }), createRecords(null))).toEqual({ play: null, result: null });
  expect(stop(ref)).toEqual({ play: null, result: null });
});

test("time spent in a hidden tab does not count", () => {
  const ref = advanceGame(begin(createReferee(), fake()), tick({ dt: 90 }), createRecords(null));
  expect(ref.play!.seconds).toBeLessThan(0.05);
});

test("a new game replaces the one under way and the old result", () => {
  const ref = begin(begin({ play: null, result: { key: "race", seconds: 1, best: 1, record: true, left: 3 } }, fake()), fake("race"));
  expect(ref.play!.game.key).toBe("race");
  expect(ref.result).toBeNull();
});
