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

const CLEAR = 30;
/** Where a small sign for this spot goes: beside the number of an area rather than over it. */
export function signSpot(x: number, z: number, size: number) {
  const at = toMap(x, z, size);
  for (const a of AREAS) {
    const o = toMap(a.x, a.z, size), dx = at.mx - o.mx, dy = at.my - o.my, d = Math.hypot(dx, dy);
    if (d < CLEAR) return d < 0.01 ? { mx: o.mx + CLEAR, my: o.my } : { mx: o.mx + (dx / d) * CLEAR, my: o.my + (dy / d) * CLEAR };
  }
  return at;
}
