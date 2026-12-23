import { mulberry32 } from "../random";
import { type Crop, type Plot, WATER_DOWN } from "./fields";

export interface Tuft { x: number; y: number; z: number; turn: number; size: number }
/** Between two rows, and between two tufts in a row. */
const APART: Record<Crop, [number, number]> = { young: [0.95, 0.8], green: [0.66, 0.62], ripe: [0.66, 0.62] }, SIZE: Record<Crop, number> = { young: 0.5, green: 0.95, ripe: 1.15 };
const MARGIN = 0.45;

/** The rice of one plot, planted by hand: in rows, but not to the centimetre. The first part of the list is a thinner crop. */
export function riceIn(p: Plot): Tuft[] {
  const [row, step] = APART[p.crop], r = mulberry32(Math.round(p.x0 * 7 + p.z0 * 31) >>> 0), out: Tuft[] = [];
  for (let z = p.z0 + MARGIN; z < p.z1 - MARGIN; z += row) for (let x = p.x0 + MARGIN; x < p.x1 - MARGIN; x += step) {
    out.push({ x: Math.min(p.x1 - 0.3, Math.max(p.x0 + 0.3, x + (r() - 0.5) * 0.22)), y: p.level - WATER_DOWN - 0.04, z: Math.min(p.z1 - 0.3, Math.max(p.z0 + 0.3, z + (r() - 0.5) * 0.12)), turn: r() * Math.PI, size: SIZE[p.crop] * (0.85 + r() * 0.35) });
  }
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [out[i], out[k]] = [out[k], out[i]];
  }
  return out;
}
