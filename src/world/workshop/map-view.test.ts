// @vitest-environment node
import { expect, test } from "vitest";
import { shoreline } from "./island";
import { arrowTurn, nearestArea, toMap } from "./map-view";
import { AREAS, createNet } from "./net";

const SIZE = 400;

test("the map is mirrored so a left turn goes left on screen", () => {
  // Heading north (+z), left is +x.
  const here = toMap(0, 0, SIZE), left = toMap(10, 0, SIZE), ahead = toMap(0, 10, SIZE);
  expect(left.mx).toBeLessThan(here.mx);
  expect(ahead.my).toBeLessThan(here.my);
  expect(arrowTurn(0.5)).toBeCloseTo(-0.5);
});

test("the whole island fits on the map", () => {
  const net = createNet();
  for (const p of [...shoreline("island"), ...net.loop.samples.map((s) => s.pos)]) {
    const { mx, my } = toMap(p.x, p.z, SIZE);
    for (const v of [mx, my]) {
      expect(v).toBeGreaterThan(4);
      expect(v).toBeLessThan(SIZE - 4);
    }
  }
});

test("the nearest area is found in a straight line, to the metre", () => {
  const a = AREAS[3];
  expect(nearestArea(a.x + 3, a.z + 4)).toEqual({ key: "projects", index: 3, distance: 5 });
});
