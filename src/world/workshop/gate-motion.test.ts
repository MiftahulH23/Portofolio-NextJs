// @vitest-environment node
import { expect, test } from "vitest";
import { gatePose, gearAngle } from "./gate-motion";

test("doors and gears move together", () => {
  expect(gatePose(0, false)).toEqual({ door: 0, gear: 0 });
  expect(gatePose(1, false).door).toBeCloseTo(1.75);
  expect(gatePose(0.5, false).gear).toBeCloseTo(gatePose(0.5, false).door * 4);
});

test("reduced motion: open at once, gears still", () => {
  for (const o of [0, 0.4, 1]) expect(gatePose(o, true)).toEqual({ door: 1.75, gear: 0 });
});

test("meshing gears turn opposite ways, and the smaller one faster", () => {
  const turns = [0, 1, 2, 3].map((i) => gearAngle(i, 1));
  expect(turns[0]).toBe(1);
  for (let i = 1; i < 4; i++) expect(Math.sign(turns[i])).toBe(-Math.sign(turns[i - 1]));
  expect(Math.abs(turns[1])).toBeCloseTo(36 / 24);
  expect(Math.abs(turns[3])).toBeCloseTo(1);
});
