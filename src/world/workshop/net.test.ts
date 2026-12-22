// @vitest-environment node
import { expect, test } from "vitest";
import { mulberry32 } from "../random";
import { AREAS, createNet } from "./net";
import { nearestOnRoad } from "./road";

const net = createNet();
const { loop, bridge } = net;

test("no road is steeper than 10% or turns tighter than 12 units", () => {
  for (const { samples } of [loop, bridge]) {
    for (let i = 3; i < samples.length - 3; i++) {
      const a = samples[i - 3].pos, b = samples[i].pos, c = samples[i + 3].pos, next = samples[i + 1];
      expect(Math.abs(next.pos.y - b.y) / (next.s - samples[i].s)).toBeLessThanOrEqual(0.1);
      const turn = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
      expect(Math.hypot(c.x - a.x, c.z - a.z) / 2 / Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeGreaterThan(12);
    }
  }
});

test("both bridge ends meet the loop at the same place and height", () => {
  for (const { pos } of [bridge.samples[0], bridge.samples.at(-1)!]) {
    const hit = nearestOnRoad(loop, pos.x, pos.z);
    expect(Math.abs(hit.lateral)).toBeLessThan(0.05);
    expect(Math.abs(hit.pos.y - pos.y)).toBeLessThan(0.02);
  }
});

test("the loop is about 860 units and never comes within 40 of itself", () => {
  expect(loop.length).toBeGreaterThan(830);
  expect(loop.length).toBeLessThan(890);
  let nearest = Infinity;
  for (const a of loop.samples) for (const b of loop.samples) {
    const along = Math.abs(a.s - b.s);
    if (Math.min(along, loop.length - along) > 63) nearest = Math.min(nearest, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z));
  }
  expect(nearest).toBeGreaterThan(40);
});

test("the quick search agrees with a full search", () => {
  const r = mulberry32(3);
  for (let i = 0; i < 500; i++) {
    const x = r() * 440 - 220, z = r() * 440 - 220;
    const full = Math.min(...[loop, bridge].map((road) => Math.abs(nearestOnRoad(road, x, z).lateral)));
    expect(Math.abs(net.nearest(x, z).lateral)).toBeCloseTo(full, 6);
    expect(net.nearestOn("bridge", x, z).lateral).toBeCloseTo(nearestOnRoad(bridge, x, z).lateral, 6);
  }
});

test("every area sits on the loop, in the order 1 2 3 4 6 5 along it", () => {
  const along = AREAS.map((a) => ({ index: a.index, hit: nearestOnRoad(loop, a.x, a.z) }));
  for (const a of along) expect(Math.abs(a.hit.lateral)).toBeLessThan(0.05);
  expect(along.sort((a, b) => a.hit.s - b.hit.s).map((a) => a.index)).toEqual([0, 1, 2, 3, 5, 4]);
});
