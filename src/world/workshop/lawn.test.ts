// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { shoreDistance } from "./island";
import { createLawn, PATCH, patchesNear } from "./lawn";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { createNet } from "./net";

const net = createNet(), layout = createLayout(net, machineSolids(en)), lawn = createLawn(net, layout);

test("grass grows off the road, off the beach and out of solid things", () => {
  const tufts = patchesNear(95, 71, 30).flatMap(([i, j]) => lawn(i, j)), solid = layout.solids.filter((s) => s.owner !== "fence").flatMap((s) => s.circles);
  expect(tufts.length).toBeGreaterThan(2000);
  expect(tufts.filter((t) => Math.abs(net.nearest(t.x, t.z).lateral) < 7)).toEqual([]);
  expect(tufts.filter((t) => shoreDistance(t.x, t.z) < 5)).toEqual([]);
  expect(tufts.filter((t) => solid.some((c) => Math.hypot(c.x - t.x, c.z - t.z) < c.r))).toEqual([]);
});

test("a patch grows the same grass each time", () => {
  expect(lawn(5, 4)).toEqual(createLawn(net, layout)(5, 4));
});

test("the patches near a spot cover the circle, nearest first", () => {
  const all = patchesNear(10, -20, 40), away = ([i, j]: readonly [number, number]) => Math.hypot((i + 0.5) * PATCH - 10, (j + 0.5) * PATCH + 20);
  for (let k = 1; k < all.length; k++) expect(away(all[k])).toBeGreaterThanOrEqual(away(all[k - 1]));
  for (let a = 0; a < 6.28; a += 0.2) {
    const x = 10 + Math.cos(a) * 39, z = -20 + Math.sin(a) * 39;
    expect(all.some(([i, j]) => i === Math.floor(x / PATCH) && j === Math.floor(z / PATCH))).toBe(true);
  }
});
