// @vitest-environment node
import { expect, test } from "vitest";
import { atLake, LANTERNS, lanternsLit } from "./lanterns";
import { shoreDistance } from "./island";
import { AREAS } from "./net";
import { START_POSE } from "./race/course";

const none = { places: {}, post: { best: null, spare: false }, solved: [] };
const lit = (have: Partial<Parameters<typeof lanternsLit>[0]>) => LANTERNS.filter((_, i) => lanternsLit({ ...none, ...have })[i]);

test("without anything achieved all six are dark", () => {
  expect(lanternsLit(none)).toEqual([false, false, false, false, false, false]);
});

test("each win in a level lights its own lantern, a second place none", () => {
  expect(lit({ places: { easy: 1, medium: 2, hard: 1 } })).toEqual(["easy", "hard"]);
});

test("a delivery in time lights one, with time to spare another", () => {
  expect(lit({ post: { best: 3, spare: false } })).toEqual(["post"]);
  expect(lit({ post: { best: 20, spare: true } })).toEqual(["post", "spare"]);
});

test("the puzzle lights its lantern after all three levels", () => {
  expect(lit({ solved: [1, 3] })).toEqual([]);
  expect(lit({ solved: [1, 2, 3] })).toEqual(["flow"]);
});

test("the lanterns are looked at from the middle of the bridge, away from where the games start", () => {
  expect(atLake(0, -41)).toBe(true);
  expect(shoreDistance(0, -41)).toBeLessThan(0);
  for (const p of [START_POSE, ...AREAS]) expect(atLake(p.x, p.z)).toBe(false);
});
