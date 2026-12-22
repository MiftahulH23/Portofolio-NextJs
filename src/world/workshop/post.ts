import { smoothstep } from "./island";

/** Sizes the post tower is drawn to: where letters leave it, the letter box they end in, and the tube's radius. */
export const HATCH = { x: 0, y: 5.55, z: 1.62 };
export const BOX = { w: 1.24, top: 2.52, back: 2.5, front: 3.2 };
export const TUBE = 0.27;
/** Turns the tube makes around the tower, and how far off it runs. */
const TURNS = 2, REACH = 2.82;

/** A letter's place in the glass tube, from the hatch (0), twice around the tower, down into the letter box (1). */
export function letterAt(progress: number): { x: number; y: number; z: number } {
  const t = Math.min(1, Math.max(0, progress)), a = t * TURNS * Math.PI * 2, r = HATCH.z + (REACH - HATCH.z) * smoothstep(0, 0.08, t);
  return { x: r * Math.sin(a), y: HATCH.y - 2.6 * t - 0.75 * smoothstep(0.94, 1, t), z: r * Math.cos(a) };
}
