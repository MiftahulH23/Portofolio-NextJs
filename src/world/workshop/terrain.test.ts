// @vitest-environment node
import { expect, test } from "vitest";
import { createRoad } from "./road";
import { BLEND, heightAt, ROAD_WIDTH_HALF } from "./terrain";

const raised = createRoad([{ x: 0, y: 5, z: 0 }, { x: 0, y: 5, z: 50 }, { x: 0, y: 5, z: 100 }]);

test("the ground is level with the road across its whole width", () => {
  for (const x of [-5.9, 0, 5.9]) expect(heightAt(raised, x, 50)).toBeCloseTo(5, 5);
});

test("the ground reaches zero past the blend", () => {
  expect(heightAt(raised, ROAD_WIDTH_HALF + BLEND + 1, 50)).toBe(0);
});

test("the slope beside the road is smooth", () => {
  for (let x = 0; x < 25; x += 0.1) expect(Math.abs(heightAt(raised, x + 0.1, 50) - heightAt(raised, x, 50))).toBeLessThan(0.12);
});
