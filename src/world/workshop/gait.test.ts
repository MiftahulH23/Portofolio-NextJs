// @vitest-environment node
import { expect, test } from "vitest";
import { footAt, gaitOf, HEEL, strideRate, TOE } from "./gait";

const PHASES = Array.from({ length: 200 }, (_, i) => i / 200);
/** The lowest point of a sole that is at `y` under the ankle and pitched toe down by `pitch`. */
const lowest = ({ y, pitch }: { y: number; pitch: number }) => Math.min(y - TOE * Math.sin(pitch), y + HEEL * Math.sin(pitch));

test("walking, one foot is always on the ground and none sinks into it", () => {
  for (const v of [0.4, 1, 2.2]) for (const p of PHASES) {
    const feet = [footAt(p, gaitOf(v)), footAt((p + 0.5) % 1, gaitOf(v))].map(lowest);
    expect(Math.min(...feet)).toBeCloseTo(0, 6);
  }
});

test("a foot on the ground stays where it was put down", () => {
  for (const v of [1, 2.2, 5]) {
    const g = gaitOf(v), dp = 0.001, moved = (v * dp) / strideRate(v);
    for (const p of PHASES.filter((p) => p < g.duty - dp)) expect(footAt(p, g).z - footAt(p + dp, g).z).toBeCloseTo(moved, 6);
  }
});

test("a step has no jump in it", () => {
  for (const v of [2.2, 5]) for (const p of PHASES) {
    const g = gaitOf(v), a = footAt(p, g), b = footAt((p + 0.005) % 1, g);
    expect(Math.hypot(a.y - b.y, a.z - b.z)).toBeLessThan(0.05);
    expect(Math.abs(a.pitch - b.pitch)).toBeLessThan(0.15);
  }
});

test("walking backwards steps backwards, and standing still not at all", () => {
  expect(strideRate(-1)).toBeCloseTo(-strideRate(1), 9);
  expect(strideRate(0)).toBe(0);
});

test("steps are long and unhurried, as people's are", () => {
  expect(strideRate(2.2)).toBeGreaterThan(1.05);
  expect(strideRate(2.2)).toBeLessThan(1.3);
  expect(strideRate(5)).toBeGreaterThan(1.3);
  expect(strideRate(5)).toBeLessThan(1.55);
});

test("walking, a foot leaves and meets the ground at the ground's own speed", () => {
  const g = gaitOf(2.2), d = 1e-4, speed = (p: number) => (footAt(p + d, g).z - footAt(p, g).z) / d;
  for (const at of [g.duty, 1]) expect(Math.abs(speed(at - 2 * d) - speed((at + d) % 1))).toBeLessThan(0.05);
});
