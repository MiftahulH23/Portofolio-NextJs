import type { Rect } from "../geometry";

/** How far along the rice is: just planted, green, or nearly ripe. */
export type Crop = "young" | "green" | "ripe";
export interface Plot extends Rect { crop: Crop; /** Height of the bunds around it. */ level: number }
/** A bank of earth between plots, running along one axis. */
export interface Bund extends Rect { along: "x" | "z" }

const COLUMNS = 5, ROWS = 3, WEST = 46, EAST = -40, FRONT = -136, DEEP = 8.6;
/** The path in from the road is wider than the bunds that only part the water. */
const EDGE = 2.4, NARROW = 1.6, PATH = 2.6;
const LEVELS = [1.3, 1, 0.7];
/** Under the bunds' tops: the water, and the mud below it. */
export const WATER_DOWN = 0.24, MUD_DOWN = 0.45;
const CROPS: Crop[] = ["green", "young", "ripe", "young", "green", "ripe", "green", "young", "ripe", "young", "young", "ripe", "green", "green", "ripe"];

const gaps = [EDGE, NARROW, PATH, NARROW, NARROW, EDGE], wide = (WEST - EAST - gaps.reduce((a, b) => a + b)) / COLUMNS;
const columns = Array.from({ length: COLUMNS }, (_, i) => {
  const x0 = EAST + gaps.slice(0, i + 1).reduce((a, b) => a + b) + i * wide;
  return { x0, x1: x0 + wide };
});
const rows = Array.from({ length: ROWS }, (_, i) => {
  const z1 = FRONT - EDGE - i * (DEEP + NARROW);
  return { z0: z1 - DEEP, z1 };
});

/** The rice fields with the bunds around them. */
export const FIELD: Rect = { x0: EAST, x1: WEST, z0: rows[ROWS - 1].z0 - EDGE, z1: FRONT };
/** From the road toward the sea, each row from east to west. */
export const PLOTS: readonly Plot[] = rows.flatMap((r, i) => columns.map((c, k) => ({ ...c, ...r, level: LEVELS[i], crop: CROPS[i * COLUMNS + k] })));
export const BUNDS: readonly Bund[] = [
  ...[...columns.map((c, i) => ({ x0: c.x0 - gaps[i], x1: c.x0 })), { x0: WEST - EDGE, x1: WEST }].map((b): Bund => ({ ...b, z0: FIELD.z0, z1: FIELD.z1, along: "z" })),
  ...[{ z0: rows[0].z1, z1: FRONT }, ...rows.slice(1).map((r, i) => ({ z0: r.z1, z1: rows[i].z0 })), { z0: FIELD.z0, z1: rows[ROWS - 1].z0 }].map((b): Bund => ({ ...b, x0: FIELD.x0, x1: FIELD.x1, along: "x" })),
];

/** Height of the bunds this far toward the sea; they slope down from one row to the next. */
export function fieldLevel(z: number) {
  for (let i = 1; i < ROWS; i++) {
    const from = rows[i - 1].z0, to = rows[i].z1;
    if (z > from) return LEVELS[i - 1];
    if (z > to) return LEVELS[i] + ((LEVELS[i - 1] - LEVELS[i]) * (z - to)) / (from - to);
  }
  return LEVELS[ROWS - 1];
}

/** How far a spot is from the fields; negative inside, by the distance to the edge. */
export function fieldEdge(x: number, z: number) {
  const dx = Math.max(FIELD.x0 - x, x - FIELD.x1), dz = Math.max(FIELD.z0 - z, z - FIELD.z1);
  return dx > 0 || dz > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dz)) : Math.max(dx, dz);
}

/** In the water of a plot, or within `by` of it. */
export const inPlot = (x: number, z: number, by = 0) => fieldEdge(x, z) < by && PLOTS.some((p) => x > p.x0 - by && x < p.x1 + by && z > p.z0 - by && z < p.z1 + by);
