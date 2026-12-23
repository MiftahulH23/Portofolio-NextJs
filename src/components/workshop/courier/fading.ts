import { type BufferGeometry, Float32BufferAttribute } from "three";

/** Fades a wall of light out from `low` toward its top. */
export function fading(g: BufferGeometry, low: number, high: number, power: number) {
  // Rounding may put the ends a hair outside, and a negative number has no such power.
  const spots = g.getAttribute("position");
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: spots.count * 3 }, (_, i) => Math.min(1, Math.max(0, 1 - (spots.getY(Math.floor(i / 3)) - low) / (high - low))) ** power), 3));
  return g;
}
