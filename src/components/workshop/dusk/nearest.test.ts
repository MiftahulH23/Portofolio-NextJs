import { Matrix4, PerspectiveCamera } from "three";
import { expect, test } from "vitest";
import { reachOf } from "./oil-palm";

const row = Array.from({ length: 10 }, (_, i) => new Matrix4().setPosition(0, 0, -2 * (i + 1)));
const camera = new PerspectiveCamera();

test("no more than the given number of trees are within reach", () => {
  const reach = reachOf(row, camera, 20, 4);
  expect(row.filter((_, i) => 2 * (i + 1) < reach)).toHaveLength(4);
});

test("where trees are few, the reach is the usual one, and those behind don't count", () => {
  expect(reachOf(row.slice(0, 3), camera, 20, 4)).toBe(20);
  expect(reachOf([...row.slice(0, 3), ...row.map((m) => new Matrix4().setPosition(0, 0, 12 - m.elements[14]))], camera, 20, 4)).toBe(20);
});
