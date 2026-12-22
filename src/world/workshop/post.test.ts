// @vitest-environment node
import { expect, test } from "vitest";
import { BOX, HATCH, letterAt, TUBE } from "./post";

test("letters go from the hatch to the box, steadily down and without jumps", () => {
  const first = letterAt(0), end = letterAt(1);
  expect([first.x, first.y, first.z]).toEqual([HATCH.x, HATCH.y, HATCH.z].map((v) => expect.closeTo(v, 1)));
  expect(Math.abs(end.x)).toBeLessThan(BOX.w / 2);
  expect(end.y).toBeLessThan(BOX.top);
  expect(end.z).toBeGreaterThan(BOX.back);
  expect(end.z).toBeLessThan(BOX.front);
  let last = first;
  for (let i = 1; i <= 1000; i++) {
    const p = letterAt(i / 1000);
    expect(p.y).toBeLessThanOrEqual(last.y);
    expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(0.06);
    last = p;
  }
});

test("letters stay inside the tube from the hatch to the box, and the tube clears the walls and itself", () => {
  for (let i = 0; i <= 400; i++) {
    const t = i / 400, p = letterAt(t);
    // The brick walls are 3 m square; past the hatch the tube keeps off them.
    if (t > 0.09) expect(Math.max(Math.abs(p.x), Math.abs(p.z)) + TUBE).toBeGreaterThan(1.5 + TUBE * 2);
    if (t > 0.1 && t < 0.45) expect(p.y - letterAt(t + 0.5).y).toBeGreaterThan(TUBE * 2);
  }
});
