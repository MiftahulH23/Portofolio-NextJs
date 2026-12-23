import { mulberry32 } from "../random";
import { inPlot } from "./fields";
import { groundHeight, shoreDistance } from "./island";
import type { Layout } from "./layout";
import type { RoadNet } from "./net";
import { PAVEMENT, pavementGap, YARD } from "./village";

/** Grass is grown in squares this wide, only where the rider is. */
export const PATCH = 14;
const TUFTS = 380;
/** The land is measured at this many steps across a patch and evened out in between, which is as fine as it is drawn. */
const STEPS = 8;

export interface Tuft { x: number; y: number; z: number; turn: number; size: number; height: number }

/** Grows one patch, always the same way. The tufts come in no particular order, so the first part of them is a thinner lawn. */
export function createLawn(net: RoadNet, { solids, reserved, village }: Layout) {
  const all = solids.filter((s) => s.owner !== "fence").flatMap((s) => s.circles), HALF = PATCH * 0.71, mosque = village.buildings.find((b) => b.kind === "mosque")!;
  return (i: number, j: number): Tuft[] => {
    const r = mulberry32(i * 7919 + j * 104729 + 17), x0 = i * PATCH, z0 = j * PATCH, mx = x0 + PATCH / 2, mz = z0 + PATCH / 2, out: Tuft[] = [];
    if (shoreDistance(mx, mz) < 5 - HALF) return out;
    const solid = all.filter((c) => Math.hypot(c.x - mx, c.z - mz) < c.r + HALF + 1);
    const paved = village.pavements.filter((p) => pavementGap([p], mx, mz) < HALF + PAVEMENT);
    const yard = reserved.find((g) => Math.hypot(g.x - mx, g.z - mz) < g.r + 3);
    const land = Array.from({ length: (STEPS + 1) ** 2 }, (_, n) => {
      const x = x0 + ((n % (STEPS + 1)) / STEPS) * PATCH, z = z0 + (Math.floor(n / (STEPS + 1)) / STEPS) * PATCH;
      return { y: groundHeight(net, x, z), shore: shoreDistance(x, z), road: Math.abs(net.nearest(x, z).lateral) };
    });
    const measured = (what: "y" | "shore" | "road", x: number, z: number) => {
      const u = ((x - x0) / PATCH) * STEPS, v = ((z - z0) / PATCH) * STEPS, a = Math.min(STEPS - 1, Math.floor(u)), b = Math.min(STEPS - 1, Math.floor(v)), n = b * (STEPS + 1) + a, s = u - a, t = v - b;
      return (land[n][what] * (1 - s) + land[n + 1][what] * s) * (1 - t) + (land[n + STEPS + 1][what] * (1 - s) + land[n + STEPS + 2][what] * s) * t;
    };
    for (let k = 0; k < TUFTS; k++) {
      const x = x0 + r() * PATCH, z = z0 + r() * PATCH, keep = r(), turn = r() * Math.PI * 2, size = 0.55 + r() * 0.6;
      // Bare spots, so that it doesn't look sown.
      const bare = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19);
      if (keep < bare * (yard ? 0.6 : 0.3) || solid.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.2) || inPlot(x, z, 0.12)) continue;
      if (measured("shore", x, z) < 6 || measured("road", x, z) < 7.4 || Math.hypot(x - mosque.x, z - mosque.z) < YARD + 0.2 || pavementGap(paved, x, z) < PAVEMENT / 2 + 0.15) continue;
      out.push({ x, y: measured("y", x, z), z, turn, size, height: yard ? 0.75 : 1 });
    }
    return out;
  };
}

/** The patches that reach within `reach` of a spot, nearest first. */
export function patchesNear(x: number, z: number, reach: number): (readonly [number, number])[] {
  const out: [number, number, number][] = [], far = reach + PATCH * 0.71;
  for (let i = Math.floor((x - reach) / PATCH); i <= Math.floor((x + reach) / PATCH); i++) for (let j = Math.floor((z - reach) / PATCH); j <= Math.floor((z + reach) / PATCH); j++) {
    const d = Math.hypot((i + 0.5) * PATCH - x, (j + 0.5) * PATCH - z);
    if (d < far) out.push([i, j, d]);
  }
  return out.sort((a, b) => a[2] - b[2]).map(([i, j]) => [i, j] as const);
}
