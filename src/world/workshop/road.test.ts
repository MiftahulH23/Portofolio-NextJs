// @vitest-environment node
import { expect, test } from "vitest";
import { createRoad, nearestOnRoad, pointAt } from "./road";

const POINTS = [
  { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 40 }, { x: 20, y: 3, z: 70 }, { x: 60, y: 4, z: 80 },
];
const straight = createRoad([{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 50 }, { x: 0, y: 0, z: 100 }]);
const climb = createRoad([{ x: 0, y: 0, z: 0 }, { x: 0, y: 5, z: 50 }, { x: 0, y: 10, z: 100 }]);

test("passes through every control point", () => {
  const { samples } = createRoad(POINTS);
  for (const p of POINTS) {
    const d = Math.min(...samples.map((s) => Math.hypot(s.pos.x - p.x, s.pos.y - p.y, s.pos.z - p.z)));
    expect(d).toBeLessThan(0.6);
  }
});

test("distance along the road grows steadily to its length", () => {
  const road = createRoad(POINTS);
  for (let i = 1; i < road.samples.length; i++) expect(road.samples[i].s).toBeGreaterThan(road.samples[i - 1].s);
  expect(road.samples.at(-1)!.s).toBe(road.length);
  expect(straight.length).toBeCloseTo(100, 1);
});

test("nearestOnRoad gives signed lateral, positive on the left", () => {
  // Heading +Z with +Y up, the rider's left is +X.
  expect(nearestOnRoad(straight, 3, 40).lateral).toBeCloseTo(3, 1);
  expect(nearestOnRoad(straight, -3, 40).lateral).toBeCloseTo(-3, 1);
  expect(nearestOnRoad(straight, -3, 40).s).toBeCloseTo(40, 1);
});

test("projects between samples, so height has no steps", () => {
  let last = nearestOnRoad(climb, 0, 20).pos.y;
  for (let z = 20.05; z < 80; z += 0.05) {
    const y = nearestOnRoad(climb, 0, z).pos.y;
    expect(Math.abs(y - last)).toBeLessThanOrEqual(0.006);
    last = y;
  }
});

test("grade is positive uphill along the path and negative downhill", () => {
  expect(nearestOnRoad(climb, 0, 50).grade).toBeCloseTo(0.1, 2);
  const down = createRoad([{ x: 0, y: 10, z: 0 }, { x: 0, y: 5, z: 50 }, { x: 0, y: 0, z: 100 }]);
  expect(nearestOnRoad(down, 0, 50).grade).toBeCloseTo(-0.1, 2);
});

test("a closed road joins without a gap, kink or step", () => {
  const ring = createRoad([{ x: 0, y: 0, z: 0 }, { x: 40, y: 2, z: 0 }, { x: 40, y: 3, z: 40 }, { x: 0, y: 1, z: 40 }], { closed: true });
  const first = ring.samples[0], last = ring.samples.at(-1)!;
  expect(last.pos).toEqual(first.pos);
  const out = ring.samples[1].pos, back = ring.samples.at(-2)!.pos;
  const turn = Math.atan2(out.x - first.pos.x, out.z - first.pos.z) - Math.atan2(last.pos.x - back.x, last.pos.z - back.z);
  expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(0.1);
});

test("pointAt walks the road by distance, and around a closed one", () => {
  expect(pointAt(straight, 40).pos.z).toBeCloseTo(40, 1);
  expect(pointAt(straight, 999).pos.z).toBeCloseTo(100, 1);
  const ring = createRoad([{ x: 0, y: 0, z: 0 }, { x: 40, y: 0, z: 0 }, { x: 40, y: 0, z: 40 }, { x: 0, y: 0, z: 40 }], { closed: true });
  expect(pointAt(ring, ring.length + 5).pos.x).toBeCloseTo(pointAt(ring, 5).pos.x, 6);
});
