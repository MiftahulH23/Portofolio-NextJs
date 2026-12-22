import { onBridge, shoreDistance, WATER_LEVEL } from "./island";
import type { RoadNet } from "./net";

/** Sizes the water mill is drawn to: where the middle of its wheel is, seen from the middle of the house, and the wheel's reach. */
export const MILL = { wheel: { x: 3.2, y: 0.7, r: 2.45 }, r: 3.4 };
/** How deep the wheel dips, and how far the middle of the house stands from the water. */
const DIP = 0.5, INLAND = 1.9;
export interface Mill { x: number; y: number; z: number; turn: number }

/** On the lake's edge near the bridge, with the wheel over the water. */
export function millSpot(net: RoadNet): Mill {
  const y = WATER_LEVEL - DIP + MILL.wheel.r - MILL.wheel.y;
  let best: Mill | null = null, near = Infinity;
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    const dx = Math.cos(a), dz = Math.sin(a);
    let d = 40;
    while (shoreDistance(dx * d, dz * d) < INLAND) d += 0.1;
    const x = dx * d, z = dz * d, off = Math.abs(net.nearestOn("bridge", x, z).lateral);
    // The wheel's axle points straight at the middle of the lake.
    if (off > 20 && off < near && !onBridge(net, x, z) && Math.abs(net.nearest(x, z).lateral) > 14) [best, near] = [{ x, y, z, turn: Math.atan2(dz, -dx) }, off];
  }
  if (!best) throw new Error("no room for the mill");
  return best;
}
