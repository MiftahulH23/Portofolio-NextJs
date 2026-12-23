import { createNet, type RoadId } from "../net";
import { pointAt } from "../road";
import { START } from "../ride";

/** A line across the way, ridden toward (dx, dz) and `half` as wide to each side. */
export interface Gate { x: number; y: number; z: number; dx: number; dz: number; half: number; road: RoadId; s: number }

const NET = createNet();
function gate(road: RoadId, s: number, half: number): Gate {
  const { pos, tan } = pointAt(NET[road], s), l = Math.hypot(tan.x, tan.z);
  return { ...pos, dx: tan.x / l, dz: tan.z / l, half, road, s };
}

/** Just ahead of where every visit begins, before the main gate. */
export const START_LINE = gate("loop", 8, 7);
export const START_POSE = START;
/** Once round the island, past the start line again, and over the lake to the far end of the bridge. */
export const COURSE: readonly Gate[] = [
  ...[128, 214, 300, 392, 470, 532, 674, 802].map((s) => gate("loop", s, 7)),
  START_LINE,
  ...[129, 232].map((s) => gate("bridge", s, 6)),
];

/** Further than this in one step is not riding but being put somewhere else. */
const JUMP = 5;
interface Spot { x: number; z: number }

/** Whether the way from `a` to `b` goes through the gate, in its direction. */
export function crosses(g: Gate, a: Spot, b: Spot): boolean {
  const from = (a.x - g.x) * g.dx + (a.z - g.z) * g.dz, to = (b.x - g.x) * g.dx + (b.z - g.z) * g.dz;
  if (from > 0 || to <= 0 || Math.hypot(b.x - a.x, b.z - a.z) > JUMP) return false;
  const t = -from / (to - from), x = a.x + (b.x - a.x) * t - g.x, z = a.z + (b.z - a.z) * t - g.z;
  return Math.abs(x * g.dz - z * g.dx) <= g.half;
}

const HEARS = 20;
/** Near enough to the start line for the bell to call a race. */
export const atStart = (x: number, z: number) => Math.hypot(x - START_LINE.x, z - START_LINE.z) < HEARS;
