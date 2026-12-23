/** Where the bike was, `EVERY` seconds apart, as [x, y, z, heading]. */
export type Trail = readonly (readonly number[])[];
const EVERY = 0.1;
const round = (n: number) => Math.round(n * 100) / 100;

/** Adds the spots that have come due by `seconds`. */
export function record(trail: Trail, seconds: number, at: { x: number; y: number; z: number; heading: number }): Trail {
  return seconds < trail.length * EVERY ? trail : [...trail, [at.x, at.y, at.z, at.heading].map(round)];
}

/** The ghost at this moment of the race, or null before and after its ride. */
export function ghostAt(trail: Trail, seconds: number): { x: number; y: number; z: number; heading: number } | null {
  const k = seconds / EVERY, i = Math.floor(k), a = trail[i], b = trail[i + 1];
  if (!a || !b) return null;
  const [x, y, z, heading] = a.map((v, j) => v + (b[j] - v) * (k - i));
  return { x, y, z, heading };
}
