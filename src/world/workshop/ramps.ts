import { createNet } from "./net";
import { pointAt } from "./road";

/** A wooden ramp: `long` up to its lip and `back` down again, `half` as wide to each side, with sloping flanks. */
export const RAMP = { long: 6, high: 1.25, half: 1.7, back: 1.8, flank: 0.5 } as const;
export interface Ramp { x: number; z: number; /** The way it is ridden. */ turn: number }

const NET = createNet();
/** Where each lip stands along the loop, and how far to the left; the other lane stays free. */
const SPOTS: readonly [number, number][] = [[366, 2.8], [444, -2.8], [648, 2.8], [776, -2.8]];
export const RAMPS: readonly Ramp[] = SPOTS.map(([s, side]) => {
  const { pos, tan } = pointAt(NET.loop, s), l = Math.hypot(tan.x, tan.z);
  return { x: pos.x + (tan.z / l) * side, z: pos.z - (tan.x / l) * side, turn: Math.atan2(tan.x, tan.z) };
});

/** Seen from a ramp's lip: `along` the way it is ridden, `across` to its left. */
function from(r: Ramp, x: number, z: number) {
  const fx = Math.sin(r.turn), fz = Math.cos(r.turn), dx = x - r.x, dz = z - r.z;
  return { along: dx * fx + dz * fz, across: Math.abs(dx * fz - dz * fx) };
}

/** How much a ramp adds to the ground here. */
export function rampHeight(x: number, z: number): number {
  for (const r of RAMPS) {
    if (Math.abs(x - r.x) > 9 || Math.abs(z - r.z) > 9) continue;
    const { along, across } = from(r, x, z);
    if (along <= -RAMP.long || along >= RAMP.back || across >= RAMP.half + RAMP.flank) continue;
    const up = along < 0 ? 1 + along / RAMP.long : 1 - along / RAMP.back;
    return RAMP.high * up * Math.min(1, (RAMP.half + RAMP.flank - across) / RAMP.flank);
  }
  return 0;
}

interface Spot { x: number; z: number }
/** Whether this move goes over a ramp's lip, the way it is ridden. */
export const overLip = (a: Spot, b: Spot) =>
  RAMPS.some((r) => {
    const was = from(r, a.x, a.z), now = from(r, b.x, b.z);
    return was.along > -RAMP.long && was.along <= 0 && now.along > 0 && now.along < RAMP.long && now.across < RAMP.half + RAMP.flank / 2;
  });

/** How far to the left of the loop's middle a ramp's deck lies at this point, with a run-up and a landing. */
export const rampAt = (s: number): number | null => SPOTS.find(([at]) => s > at - RAMP.long - 5 && s < at + 5)?.[1] ?? null;
const LAP = NET.loop.length;
/** How far to the left the ramp between two spots of the loop lies, however many laps on; null without one. */
export const rampBetween = (from: number, to: number): number | null => SPOTS.find(([at]) => (((at - from) % LAP) + LAP) % LAP < to - from)?.[1] ?? null;
