// @vitest-environment node
import { expect, test } from "vitest";
import { type Board, boardOf, cheapest, FLOW_LEVELS, spent, type Tile, trace, turned } from "./flow";
import { createFlowLog } from "./log";

const seeds = Array.from({ length: 30 }, (_, i) => i + 1), levels = [1, 2, 3] as const;
const tile = (links: Tile["links"], station: number | null = null): Tile => ({ links, station, turns: 0 });
const N = 0, E = 1, S = 2, W = 3;
/** Browser, Front-End, API and Database in a row, with a straight piece between each. */
const row = (order = [1, 2]): Board => ({
  cols: 7, rows: 1,
  tiles: [tile([[E, E]], 0), tile([[E, W]]), tile([[E, W]], order[0]), tile([[E, W]]), tile([[E, W]], order[1]), tile([[E, W]]), tile([[W, W]], 3)],
});

test("data runs from the browser through every station to the database", () => {
  const t = trace(row());
  expect(t).toMatchObject({ reached: 4, done: true });
  expect(t.lit.map((l) => l.cell)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

test("a piece turned the wrong way stops it there", () => {
  const board = turned(row(), 3);
  expect(trace(board)).toMatchObject({ reached: 2, done: false });
  expect(trace(board).lit.map((l) => l.cell)).toEqual([0, 1, 2]);
  expect(trace(turned(board, 3)).done).toBe(true);
});

test("a station out of turn does not take the data", () => {
  expect(trace(row([2, 1]))).toMatchObject({ reached: 1, done: false });
});

test("stations stay as they are", () => {
  const board = row();
  expect(turned(board, 2)).toBe(board);
});

test("a crossing carries both ways apart, and a double bend each of its own", () => {
  const cross: Board = { cols: 3, rows: 1, tiles: [tile([[E, E]], 0), tile([[N, S], [E, W]]), tile([[E, W]])] };
  expect(trace(cross).lit).toEqual([{ cell: 0, link: 0 }, { cell: 1, link: 1 }, { cell: 2, link: 0 }]);
  const bend: Board = { cols: 2, rows: 2, tiles: [tile([[E, E]], 0), tile([[N, E], [S, W]]), tile([[N, S]]), tile([[N, S]])] };
  expect(trace(bend).lit.map((l) => l.cell)).toEqual([0, 1, 3]);
});

test.each(levels)("level %i: every board starts unsolved with only the browser lit, and can be solved", (level) => {
  for (const seed of seeds) {
    const { board, answer } = boardOf(level, seed), { cols, rows } = FLOW_LEVELS[level];
    expect(board.tiles).toHaveLength(cols * rows);
    expect(board.tiles.map((t) => t.station).filter((s) => s !== null).sort()).toEqual([0, 1, 2, 3]);
    expect(trace(board)).toMatchObject({ reached: 1, done: false });
    const solved = answer.reduce((b, n, cell) => Array.from({ length: n }).reduce<Board>((now) => turned(now, cell), b), board);
    expect(trace(solved).done).toBe(true);
  }
});

test("turns are counted, also those that were taken for nothing", () => {
  const board = turned(turned(row(), 3), 1);
  expect(spent(board)).toBe(2);
  expect(spent(turned(board, 2))).toBe(2);
});

test("the fewest turns that let the data through are found", () => {
  expect(cheapest(row())).toBe(0);
  // The straight piece needs one more turn to lie as before.
  expect(cheapest(turned(row(), 3))).toBe(1);
  expect(cheapest(row([2, 1]))).toBe(Infinity);
});

test.each(levels)("level %i: the turns allowed are enough for the hidden way, but leave little to waste", (level) => {
  for (const seed of seeds) {
    const { board, answer, limit } = boardOf(level, seed), needed = answer.reduce((a, b) => a + b, 0), fewest = cheapest(board);
    expect(needed).toBeGreaterThanOrEqual([0, 9, 15, 22][level]);
    expect(limit).toBeGreaterThan(needed);
    expect(limit).toBeLessThanOrEqual(Math.ceil(fewest * [0, 1.65, 1.45, 1.3][level]));
  }
});

test("a board is drawn quickly enough not to be noticed", () => {
  const from = performance.now();
  for (const seed of seeds) boardOf(3, seed);
  expect((performance.now() - from) / seeds.length).toBeLessThan(120);
});

test("the way gets longer with each level, and passes itself from the second on", () => {
  const twice = (b: Board) => b.tiles.filter((t) => t.links.length === 2).length;
  const long = levels.map((level) => seeds.reduce((sum, seed) => sum + boardOf(level, seed).length, 0) / seeds.length);
  expect(long[0]).toBeGreaterThanOrEqual(14);
  expect(long[1]).toBeGreaterThan(long[0] + 4);
  expect(long[2]).toBeGreaterThan(long[1] + 4);
  for (const seed of seeds) {
    expect(twice(boardOf(1, seed).board)).toBe(0);
    expect(twice(boardOf(2, seed).board)).toBeGreaterThanOrEqual(1);
    expect(twice(boardOf(3, seed).board)).toBeGreaterThanOrEqual(3);
  }
});

test("a seed always gives the same board, and other seeds others", () => {
  expect(boardOf(2, 5)).toEqual(boardOf(2, 5));
  expect(new Set(seeds.map((s) => JSON.stringify(boardOf(2, s).board))).size).toBe(seeds.length);
});

test("solved levels are kept, and broken or missing storage does no harm", () => {
  const kept = new Map<string, string>(), shelf = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  const log = createFlowLog(shelf);
  for (const l of [3, 1, 3] as const) log.solved(l);
  expect(createFlowLog(shelf).get()).toEqual([1, 3]);
  for (const bad of ["{", "null", "7", '[9,"1"]']) {
    kept.forEach((_, k) => kept.set(k, bad));
    expect(createFlowLog(shelf).get()).toEqual([]);
  }
  const closed = createFlowLog(() => { throw new Error("no storage"); });
  closed.solved(2);
  expect(closed.get()).toEqual([2]);
});
