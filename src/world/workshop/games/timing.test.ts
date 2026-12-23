// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import type { Game, Tick } from "./game";
import { assemblyGame, lanternGame, onTime, sortingGame } from "./timing";

const home = { x: 0, z: 0 }, DT = 1 / 60;
const jobs = (n: number) => Array.from({ length: n }, (_, i) => ({ ...en.experience[0], company: `c${i}` }));
const groups = (n: number, items = 5) => Array.from({ length: n }, (_, i) => ({ ...en.skills[0], group: `g${i}`, items: Array.from({ length: items }, (_, k) => `t${k}`) }));
/** Plays until the end with a rule for when to press; returns the time, or null after three minutes. */
function run<K extends "lanterns" | "assembly" | "sorting">(game: Game<K>, press: (state: ReturnType<Game<K>["start"]>, frame: number) => boolean) {
  let state = game.start(home), missed = 0;
  for (let i = 0; i < 180 * 60; i++) {
    const tick: Tick = { x: 0, z: 0, v: 0, dt: DT, pressed: press(state, i) }, next = game.step(state, tick);
    expect(next.done).toBeGreaterThanOrEqual(state.done);
    [state, missed] = [next, next.missed];
    if (state.done >= game.total) return { seconds: i * DT, missed };
  }
  return null;
}

test("a rider with good timing finishes each game in 8 to 40 seconds, without a miss", () => {
  for (const game of [lanternGame(home, en.skills), assemblyGame(home, en.experience), sortingGame(home)]) {
    const played = run(game as Game<"sorting">, (s) => onTime(game as Game<"sorting">, s));
    expect(played, game.key).toMatchObject({ missed: 0 });
    expect(played!.seconds, game.key).toBeGreaterThan(8);
    expect(played!.seconds, game.key).toBeLessThan(40);
  }
});

test("pressing all the time is slower than good timing", () => {
  for (const game of [lanternGame(home, en.skills), assemblyGame(home, en.experience), sortingGame(home)] as unknown as Game<"sorting">[]) {
    const good = run(game, (s) => onTime(game, s))!, mash = run(game, (_, i) => i % 6 === 0);
    if (mash) expect(mash.seconds, game.key).toBeGreaterThan(good.seconds);
    expect(mash?.missed ?? 1).toBeGreaterThan(0);
  }
});

test("a person who reacts a little late still gets through", () => {
  for (const game of [lanternGame(home, en.skills), assemblyGame(home, en.experience), sortingGame(home)] as unknown as Game<"sorting">[]) {
    let since = 0;
    const late = run(game, (s) => (since = onTime(game, s) ? since + 1 : 0) === 9);
    expect(late, game.key).toMatchObject({ missed: 0 });
  }
});

test("the games can be finished with other content", () => {
  const games = [...[1, 4, 8].map((n) => lanternGame(home, groups(n))), lanternGame(home, groups(2, 0)), lanternGame(home, groups(1, 12)), ...[1, 3, 10].map((n) => assemblyGame(home, jobs(n)))];
  for (const g of games as unknown as Game<"sorting">[]) expect(run(g, (s) => onTime(g, s) && onTime(g, g.step(s, { x: 0, z: 0, v: 0, dt: DT, pressed: false }))), `${g.key} ${g.total}`).toMatchObject({ missed: 0 });
});

test("a press too early is a miss, and the next one has to wait a moment", () => {
  const game = lanternGame(home, en.skills), press: Tick = { x: 0, z: 0, v: 0, dt: DT, pressed: true };
  const once = game.step({ ...game.start(home), at: 2, wait: 0 }, press);
  expect(once).toMatchObject({ done: 0, missed: 1 });
  expect(game.step(once, press)).toMatchObject({ done: 0, missed: 1 });
});
