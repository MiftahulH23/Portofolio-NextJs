import { nearestOnRoad, type RoadPath } from "./road";

export const ROAD_WIDTH_HALF = 6;
/** Width of the slope between the road's edge and level ground. */
export const BLEND = 14;

export function heightAt(road: RoadPath, x: number, z: number): number {
  const hit = nearestOnRoad(road, x, z);
  const t = Math.min(1, Math.max(0, (Math.abs(hit.lateral) - ROAD_WIDTH_HALF) / BLEND));
  return hit.pos.y * (1 - t * t * (3 - 2 * t));
}
