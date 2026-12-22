// @vitest-environment node
import { expect, test } from "vitest";
import { groundHeight, SEA_LEVEL } from "./landscape";
import { createSlice } from "./slice";
import { heightAt } from "./terrain";

const { road } = createSlice();

test("wherever the bike can go, the ground drawn is the ground ridden", () => {
  for (const [x, z] of [[0, 0], [13.9, 30], [-13.9, 30], [38, 80], [100, 88]]) expect(groundHeight(road, x, z)).toBeCloseTo(heightAt(road, x, z), 6);
});

test("the island ends below the sea on every side", () => {
  for (const [x, z] of [[-130, 40], [230, 60], [40, -130], [40, 220]]) expect(groundHeight(road, x, z)).toBeLessThan(SEA_LEVEL - 0.5);
});
