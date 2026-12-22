import { nearestOnRoad, type RoadPath } from "./road";
import { heightBeside, smoothstep } from "./terrain";

export const SEA_LEVEL = -0.9;
const SEA_BED = -3;

/** Low rolling hills, 0 to 5 high. */
const hills = (x: number, z: number) => 2.5 + 1.6 * Math.sin(x * 0.055 + 1) * Math.cos(z * 0.048) + 0.9 * Math.sin(x * 0.11 - z * 0.09);

/** The whole island: `heightAt` near the road, then hills, then a beach running into the sea. */
export function groundHeight(road: RoadPath, x: number, z: number): number {
  const hit = nearestOnRoad(road, x, z);
  const away = Math.abs(hit.lateral);
  const land = heightBeside(hit) + hills(x, z) * smoothstep(34, 62, away);
  return land + (SEA_BED - land) * smoothstep(58, 95, away);
}
