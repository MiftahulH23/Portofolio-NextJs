type V = [number, number];

/** The blue sheet on the drafting table, in metres from its middle. */
export const SHEET = { w: 8.2, h: 5.2 };
/** Where the words go: the degree on two rows, the institution, then the years and the grade. `y` is a row's middle. */
export const ROWS: readonly { x: number; y: number; w: number; h: number }[] = [
  { x: -0.95, y: 1.6, w: 4.75, h: 0.72 }, { x: -0.95, y: 0.88, w: 4.75, h: 0.72 }, { x: -0.95, y: 0.02, w: 4.75, h: 0.62 }, { x: -0.95, y: -0.7, w: 4.75, h: 0.56 },
];

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): V[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

const CAP: V = [-2.55, 1.15];
const LINES: readonly V[][] = [
  // A graduation cap: its board, the crown under it, and the tassel.
  [[0, 0.62], [1.35, 0], [0, -0.62], [-1.35, 0], [0, 0.62]].map(([x, y]): V => [CAP[0] + x, CAP[1] + y]),
  [[CAP[0] - 0.8, CAP[1] - 0.27], ...arc(CAP[0], CAP[1] - 1.05, 0.8, 0.28, Math.PI, Math.PI * 2, 10), [CAP[0] + 0.8, CAP[1] - 0.27]],
  [[CAP[0], CAP[1]], [CAP[0] + 1.12, CAP[1] - 0.16], [CAP[0] + 1.12, CAP[1] - 0.95], [CAP[0] + 0.98, CAP[1] - 1.35], [CAP[0] + 1.26, CAP[1] - 1.35], [CAP[0] + 1.12, CAP[1] - 0.95]],
  // The rolled diploma and its ribbon.
  [[-3.55, -0.72], [-1.75, -0.72], ...arc(-1.75, -1, 0.13, 0.28, Math.PI / 2, -Math.PI / 2, 6), [-3.55, -1.28], ...arc(-3.55, -1, 0.13, 0.28, -Math.PI / 2, -Math.PI * 2.5, 12)],
  [[-2.75, -0.72], [-2.75, -1.28], [-2.95, -1.62], [-2.65, -1.5], [-2.35, -1.62], [-2.55, -1.28], [-2.55, -0.72]],
  // A row of bamboo shoots along the foot of the sheet.
  [[-3.85, -2.35], ...Array.from({ length: 14 }, (_, i): V[] => [[-3.85 + (i + 0.5) * 0.55, -1.9], [-3.85 + (i + 1) * 0.55, -2.35]]).flat()],
  [[3.85, -2.45], [-3.85, -2.45]],
];

/** A stretch of the pen's way. `until` is when it gets to the end, from 0 to 1; `row` is set while it writes. */
export interface Piece { from: V; to: V; until: number; row?: number }
interface Move extends Piece { down: boolean; since: number }

const MOVES: readonly Move[] = (() => {
  const out: Move[] = [];
  let at: V = LINES[0][0], time = 0;
  const go = (to: V, cost: number, down: boolean, row?: number) => {
    out.push({ from: at, to, since: time, until: (time += cost), down, row });
    at = to;
  };
  const travel = (to: V) => Math.hypot(to[0] - at[0], to[1] - at[1]) > 1e-6 && go(to, Math.hypot(to[0] - at[0], to[1] - at[1]) * 0.35, false);
  for (const line of LINES) {
    travel(line[0]);
    for (const to of line.slice(1)) {
      const start = at, d = Math.hypot(to[0] - at[0], to[1] - at[1]), n = Math.ceil(d / 0.12);
      for (let i = 1; i <= n; i++) go([start[0] + ((to[0] - start[0]) * i) / n, start[1] + ((to[1] - start[1]) * i) / n], d / n, true);
    }
  }
  ROWS.forEach(({ x, y, w }, row) => {
    travel([x, y]);
    for (let i = 1; i <= 60; i++) go([x + (w * i) / 60, y], (w / 60) * 0.9, true, row);
  });
  return out.map((m) => ({ ...m, since: m.since / time, until: m.until / time }));
})();

/** What the pen leaves on the sheet, in the order it is drawn. */
export const PIECES: readonly Piece[] = MOVES.filter((m) => m.down);

/** How many of the list are finished by `progress`; the list is in order of time. */
export function finished(list: readonly Piece[], progress: number): number {
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].until <= progress) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The tip of the pen, from the first line (0) to the last letter (1). */
export function penAt(progress: number): { x: number; y: number; down: boolean } {
  const m = MOVES[Math.min(MOVES.length - 1, finished(MOVES, progress))], t = Math.min(1, Math.max(0, (progress - m.since) / (m.until - m.since)));
  const x = m.from[0] + (m.to[0] - m.from[0]) * t, row = m.row === undefined ? null : ROWS[m.row];
  // While writing, the tip goes up and down as a hand does.
  const wave = row ? Math.sin(((x - row.x) / row.w) * Math.PI * 24) * row.h * 0.26 : 0;
  return { x, y: m.from[1] + (m.to[1] - m.from[1]) * t + wave, down: m.down };
}
