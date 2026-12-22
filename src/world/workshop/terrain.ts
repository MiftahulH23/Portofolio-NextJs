import { nearestOnRoad, type RoadHit, type RoadPath } from "./road";

export const ROAD_WIDTH_HALF = 6;
/** Width of the slope between the road's edge and level ground. */
export const BLEND = 14;

export const smoothstep = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

export const heightBeside = (hit: RoadHit) => hit.pos.y * (1 - smoothstep(ROAD_WIDTH_HALF, ROAD_WIDTH_HALF + BLEND, Math.abs(hit.lateral)));

export const heightAt = (road: RoadPath, x: number, z: number): number => heightBeside(nearestOnRoad(road, x, z));
