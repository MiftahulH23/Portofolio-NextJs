import { mulberry32, pick, type Rand } from "../../random";

/** Sides of a cell, clockwise: 0 top, 1 right, 2 bottom, 3 left. */
export type Side = 0 | 1 | 2 | 3;
/** Two sides that data can pass between; the same side twice where it starts or ends. */
export type Link = readonly [Side, Side];
export interface Tile { /** As they lie before any turning. */ links: readonly Link[]; /** 0 Browser, 1 Front-End, 2 API, 3 Database; null for a piece that can be turned. */ station: number | null; /** Quarter turns clockwise so far. */ turns: number }
export interface Board { cols: number; rows: number; tiles: readonly Tile[] }
export type FlowLevel = 1 | 2 | 3;

export const STATIONS = 4;
/** `way` is how many steps the data takes at least, `twice` how many cells it passes through a second time, `turns` how many it takes at least to open, and `spare` the share of turns allowed on top of those the hidden way needs. */
export const FLOW_LEVELS: Record<FlowLevel, { cols: number; rows: number; way: number; twice: number; turns: number; spare: number }> = {
  1: { cols: 6, rows: 5, way: 14, twice: 0, turns: 9, spare: 0.3 }, 2: { cols: 6, rows: 6, way: 21, twice: 1, turns: 15, spare: 0.2 }, 3: { cols: 7, rows: 7, way: 30, twice: 3, turns: 22, spare: 0.12 },
};

const spin = (s: number, by: number) => (((s + by) % 4) + 4) % 4 as Side;
/** The tile's links as they lie now. */
export const linksOf = ({ links, turns }: Tile): Link[] => links.map(([a, b]) => [spin(a, turns), spin(b, turns)]);

export function turned(board: Board, cell: number): Board {
  if (board.tiles[cell].station !== null) return board;
  return { ...board, tiles: board.tiles.map((t, i) => (i === cell ? { ...t, turns: t.turns + 1 } : t)) };
}

/** Quarter turns taken on this board so far. */
export const spent = (board: Board) => board.tiles.reduce((sum, t) => sum + t.turns, 0);

function beside({ cols, rows }: Pick<Board, "cols" | "rows">, cell: number, side: Side): number | null {
  const x = (cell % cols) + [0, 1, 0, -1][side], y = Math.floor(cell / cols) + [-1, 0, 1, 0][side];
  return x < 0 || y < 0 || x >= cols || y >= rows ? null : y * cols + x;
}

export interface Trace { /** The links that carry data, in order. */ lit: { cell: number; link: number }[]; /** Stations with data, the browser included. */ reached: number; done: boolean }

/** Follows the data from the browser as far as the pieces let it. */
export function trace(board: Board): Trace {
  let cell: number | null = board.tiles.findIndex((t) => t.station === 0), out = linksOf(board.tiles[cell])[0][1], reached = 1;
  const lit = [{ cell, link: 0 }];
  // Every link is passed at most once in each direction.
  for (let i = 0; i < board.tiles.length * 4; i++) {
    cell = beside(board, cell, out);
    if (cell === null) break;
    const tile = board.tiles[cell], into = spin(out, 2), links = linksOf(tile), link = links.findIndex((l) => l.includes(into));
    if (link < 0 || (tile.station !== null && tile.station !== reached)) break;
    lit.push({ cell, link });
    if (tile.station !== null) reached++;
    if (reached === STATIONS) return { lit, reached, done: true };
    const [a, b] = links[link];
    out = a === into ? b : a;
  }
  return { lit, reached, done: false };
}

/** No way through may need fewer turns than this: the least over every way, with each piece turned as it comes. */
export function cheapest(board: Board): number {
  const start = board.tiles.findIndex((t) => t.station === 0), [[, out]] = linksOf(board.tiles[start]), cost = new Map<number, number>(), queue: number[][] = [];
  const reach = (turns: number, from: number, side: Side, next: number) => {
    const cell = beside(board, from, side);
    if (cell === null) return;
    const key = (cell * 4 + spin(side, 2)) * STATIONS + next;
    if (turns >= (cost.get(key) ?? Infinity)) return;
    cost.set(key, turns);
    (queue[turns] ??= []).push(key);
  };
  reach(0, start, out, 1);
  for (let turns = 0; turns < queue.length; turns++) for (const key of queue[turns] ?? []) {
    if (cost.get(key) !== turns) continue;
    const next = key % STATIONS, into = (Math.floor(key / STATIONS) % 4) as Side, cell = Math.floor(key / STATIONS / 4), tile = board.tiles[cell];
    if (tile.station !== null && tile.station !== next) continue;
    for (const by of tile.station === null ? [0, 1, 2, 3] : [0]) {
      const link = linksOf({ ...tile, turns: tile.turns + by }).find((l) => l.includes(into));
      if (!link) continue;
      if (tile.station === STATIONS - 1) return turns;
      reach(turns + by, cell, link[0] === into ? link[1] : link[0], tile.station === null ? next : next + 1);
    }
  }
  return Infinity;
}

interface Step { cell: number; into: Side | null; out: Side | null }

/** A random way over the board that may pass through a cell twice when both passes fit on one piece. */
function wander(r: Rand, size: { cols: number; rows: number; way: number; twice: number }): Step[] | null {
  const steps: Step[] = [{ cell: Math.floor(r() * size.cols * size.rows), into: null, out: null }];
  let again = 0;
  while (steps.length < size.way || again < size.twice) {
    if (steps.length > size.way + 8) return null;
    const here = steps[steps.length - 1], before = steps.slice(0, -1).find((s) => s.cell === here.cell);
    const ways = ([0, 1, 2, 3] as Side[]).filter((out) => {
      if (out === here.into) return false;
      // The second pass must use the two sides the first one left, as a crossing or a double bend.
      if (before && (out === before.into || out === before.out)) return false;
      const next = beside(size, here.cell, out);
      if (next === null) return false;
      const met = steps.filter((s) => s.cell === next);
      if (!met.length) return true;
      const [m] = met, side = spin(out, 2);
      return size.twice > 0 && met.length === 1 && m.into !== null && m !== here && side !== m.into && side !== m.out;
    });
    if (!ways.length) return null;
    here.out = pick(r, ways);
    const cell = beside(size, here.cell, here.out)!;
    if (steps.some((s) => s.cell === cell)) again++;
    steps.push({ cell, into: spin(here.out, 2), out: null });
  }
  return steps;
}

/** Whether the piece in two sides' place looks the same after this many quarter turns. */
const same = (a: readonly Link[], b: readonly Link[]) => a.every(([p, q]) => b.some((l) => l.includes(p) && l.includes(q)));

/** How many turns more than the cheapest way the hidden one may need, as a share. */
const NEAR = 1.12;

/** A board with a way through it, scrambled. `answer` is how often each piece must be turned to open that way, `limit` the turns allowed, and `length` its steps. */
export function boardOf(level: FlowLevel, seed: number): { board: Board; answer: number[]; limit: number; length: number } {
  const size = FLOW_LEVELS[level], { cols, rows } = size, r = mulberry32(seed * 7919 + level);
  for (;;) {
    const way = wander(r, size), visits = (cell: number) => way!.filter((s) => s.cell === cell);
    if (!way) continue;
    const end = way.length - 1, once = (i: number) => visits(way[i].cell).length === 1;
    // The two stations in between stand about a third apart, where the way passes only once.
    const [one, two] = [1, 2].map((k) => [0, 1, -1, 2, -2].map((d) => Math.round((end * k) / 3) + d).find(once));
    if (one === undefined || two === undefined || !once(0) || !once(end) || one >= two) continue;
    const stations = new Map([0, one, two, end].map((i, n) => [way[i].cell, n]));
    const solved = Array.from({ length: cols * rows }, (_, cell): Tile => {
      const links = visits(cell).map((s): Link => [(s.into ?? s.out)!, (s.out ?? s.into)!]);
      if (links.length) return { links, station: stations.get(cell) ?? null, turns: 0 };
      // Where the way does not go, pieces like the others lead astray.
      const stray = size.twice && r() < 0.2 ? ([[[0, 2], [1, 3]], [[0, 1], [2, 3]]] as Link[][])[r() < 0.5 ? 0 : 1] : ([[[0, 1]], [[0, 2]]] as Link[][])[r() < 0.62 ? 0 : 1];
      return { links: stray, station: null, turns: 0 };
    });
    for (let n = 0; n < 40; n++) {
      const tiles = solved.map((t) => {
        if (t.station !== null) return t;
        const by = Math.floor(r() * 4);
        return { ...t, links: t.links.map(([a, b]): Link => [spin(a, by), spin(b, by)]) };
      }), board = { cols, rows, tiles };
      if (trace(board).reached > 1) continue;
      const answer = tiles.map((t, i) => (visits(i).length ? [0, 1, 2, 3].find((k) => same(linksOf({ ...t, turns: k }), solved[i].links))! : 0)), needed = answer.reduce((a, b) => a + b, 0);
      // Another way that is much cheaper would make the limit generous.
      if (needed < size.turns || needed > cheapest(board) * NEAR) continue;
      return { board, answer, limit: needed + Math.max(2, Math.round(needed * size.spare)), length: way.length };
    }
  }
}
