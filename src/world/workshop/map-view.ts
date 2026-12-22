import { AREAS, type AreaKey } from "./net";

/** World units across the map; the island is about 380 wide. */
const SPAN = 404;

/** Mirrored on x so that a left turn in the world is a left turn on the map. */
export const toMap = (x: number, z: number, size: number) => ({ mx: (0.5 - x / SPAN) * size, my: (0.5 - z / SPAN) * size });
export const arrowTurn = (heading: number) => -heading;

export function nearestArea(x: number, z: number): { key: AreaKey; index: number; distance: number } {
  let best = AREAS[0], d = Infinity;
  for (const a of AREAS) {
    const away = Math.hypot(a.x - x, a.z - z);
    if (away < d) [best, d] = [a, away];
  }
  return { key: best.key, index: best.index, distance: Math.round(d) };
}
