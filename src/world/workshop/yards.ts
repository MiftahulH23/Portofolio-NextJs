import { mulberry32 } from "../random";
import { groundHeight } from "./island";
import type { Layout } from "./layout";
import type { RoadNet } from "./net";
import { from, PAVEMENT, pavementGap } from "./village";

export interface Spot { x: number; y: number; z: number; turn: number }
/** Washing lines run along +Z of their turn. */
export interface Yards { lines: Spot[]; hens: Spot[] }
/** Length of a washing line. */
export const LINE = 3.4;
const HENS = 3;

/** What lies about the houses on posts. None of it is solid. */
export function createYards(net: RoadNet, { things, solids, village }: Pick<Layout, "things" | "solids" | "village">): Yards {
  const circles = solids.flatMap((s) => s.circles), r = mulberry32(31), lines: Spot[] = [], hens: Spot[] = [];
  const open = (p: { x: number; z: number }, by: number) => circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r + by) && Math.abs(net.nearest(p.x, p.z).lateral) > 7 + by && pavementGap(village.pavements, p.x, p.z) > PAVEMENT / 2 + by;
  const spot = (p: { x: number; z: number }, turn: number): Spot => ({ ...p, y: groundHeight(net, p.x, p.z), turn });
  for (const t of things) if (t.stilts) {
    for (const [left, ahead] of [[5.6, -0.5], [-5.6, -0.5], [6.4, 1], [-6.4, 1]]) {
      const p = from(t, left * t.scale, ahead);
      if (![-0.5, -0.25, 0, 0.25, 0.5].every((k) => open({ x: p.x + Math.sin(t.turn) * LINE * k, z: p.z + Math.cos(t.turn) * LINE * k }, 0.3))) continue;
      lines.push(spot(p, t.turn));
      break;
    }
    for (let n = 0, tries = 0; n < HENS && tries < 30; tries++) {
      const p = from(t, (r() - 0.5) * 11, 4 + r() * 4), turn = r() * Math.PI * 2;
      if (!open(p, 0.3) || hens.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 0.8)) continue;
      hens.push(spot(p, turn));
      n++;
    }
  }
  return { lines, hens };
}
