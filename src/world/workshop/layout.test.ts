// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import type { BikeInput } from "../bike";
import { onBridge, rideHeight, shoreDistance } from "./island";
import { BIG, createLayout } from "./layout";
import { AREAS } from "./net";
import { machineSolids } from "./machines";
import { roomBehind } from "./orbit";
import { pointAt } from "./road";
import { createRide, GATE_POSTS, stepRide, type RideState } from "./ride";

const { net, state } = createRide();
const layout = createLayout(net, machineSolids(en));
const { things, reserved, obstacles, solids } = layout;

test("no stretch of road looks empty", () => {
  for (const road of [net.loop, net.bridge]) for (let s = 0; s < road.length; s += 10) {
    const { pos } = pointAt(road, s);
    if (onBridge(net, pos.x, pos.z)) continue;
    const within = (d: number) => things.filter((t) => Math.hypot(t.x - pos.x, t.z - pos.z) < d);
    expect(within(45).length, `s ${s}`).toBeGreaterThanOrEqual(12);
    expect(within(70).filter((t) => BIG.has(t.kind)).length, `s ${s}`).toBeGreaterThanOrEqual(1);
  }
});

test("nothing solid stands on a road, in the water or on reserved ground", () => {
  expect(obstacles.circles.length).toBeGreaterThan(300);
  // The water mill belongs at the water's edge.
  // An arch spans the road, so its posts stand right beside it.
  for (const { owner, circles } of solids) if (owner !== "mill") for (const c of circles) {
    expect(Math.abs(net.nearest(c.x, c.z).lateral) - c.r).toBeGreaterThanOrEqual(owner === "arch" ? 6.7 : 8);
    expect(shoreDistance(c.x, c.z) - c.r).toBeGreaterThan(4);
  }
  for (const { owner, circles } of solids) if (owner !== "site" && owner !== "machine") for (const c of circles) for (const g of reserved) {
    expect(Math.hypot(c.x - g.x, c.z - g.z), owner).toBeGreaterThan(g.r + c.r);
  }
});

test("solid things leave at least 2.5 units between them, so no one gets wedged", () => {
  const all = [...solids.map((s) => s.circles), GATE_POSTS];
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    for (const p of a) for (const q of b) if (Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r < 2.5) expect.fail(`${p.x.toFixed(1)},${p.z.toFixed(1)} is too close to ${q.x.toFixed(1)},${q.z.toFixed(1)}`);
  }));
});

test("areas 2 to 6 each have a sign beside the road and room for their machine", () => {
  const signs = things.filter((t) => t.kind === "sign");
  expect(signs.map((s) => s.tint)).toEqual([1, 2, 3, 4, 5]);
  expect(reserved).toHaveLength(5);
  AREAS.slice(1).forEach((a, i) => {
    expect(Math.hypot(signs[i].x - a.x, signs[i].z - a.z)).toBeLessThan(20);
    expect(reserved[i].r).toBeGreaterThanOrEqual(14);
    expect(Math.hypot(reserved[i].x - a.x, reserved[i].z - a.z)).toBeLessThan(45);
  });
});

test("the same seed gives the same island", () => {
  expect(createLayout(net, machineSolids(en)).things).toEqual(things);
});

test("every open spot on the island connects to the road", () => {
  // In steps of half a unit.
  const N = 780, at = (i: number) => (i - N / 2) / 2, index = (v: number) => v * 2 + N / 2, cell = (i: number, j: number) => i * N + j;
  // A bike (radius 0.6) with a little to spare.
  const free = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) free[cell(i, j)] = shoreDistance(at(i), at(j)) >= 3 ? 1 : 0;
  for (const p of obstacles.rects) for (let i = Math.ceil(index(p.x0 - 0.7)); i <= index(p.x1 + 0.7); i++) for (let j = Math.ceil(index(p.z0 - 0.7)); j <= index(p.z1 + 0.7); j++) free[cell(i, j)] = 0;
  for (const c of [...obstacles.circles, ...GATE_POSTS]) {
    const reach = c.r + 0.75;
    for (let i = Math.floor(index(c.x - reach)); i <= index(c.x + reach) + 1; i++) for (let j = Math.floor(index(c.z - reach)); j <= index(c.z + reach) + 1; j++) {
      if (Math.hypot(at(i) - c.x, at(j) - c.z) < reach) free[cell(i, j)] = 0;
    }
  }
  const queue = [cell(Math.round(index(state.bike.x)), Math.round(index(state.bike.z)))];
  free[queue[0]] = 2;
  while (queue.length) {
    const k = queue.pop()!;
    for (const next of [k - 1, k + 1, k - N, k + N]) if (free[next] === 1) queue.push((free[next] = 2, next));
  }
  const cut = Array.from(free.keys()).filter((k) => free[k] === 1).map((k) => `${at(Math.floor(k / N))},${at(k % N)}`);
  expect(cut).toEqual([]);
});

test("head-on against a tree, gas and a turn get the rider past it", () => {
  // One that stands by itself: nothing else solid within 5 of its trunk.
  const t = things.find((x) => x.kind === "round" && solids.every(({ circles }) => circles.every((c) => (c.x === x.x && c.z === x.z) || Math.hypot(c.x - x.x, c.z - x.z) - c.r > 5)))!;
  const gas: BikeInput = { gas: true, brake: false, left: false, right: false, boost: false };
  let s: RideState = { ...state, bike: { ...state.bike, x: t.x - 6, z: t.z, heading: Math.PI / 2 }, y: rideHeight(net, t.x - 6, t.z) };
  for (let i = 0; i < 180; i++) s = stepRide(net, obstacles, s, gas, 1 / 60);
  for (let i = 0; i < 240; i++) s = stepRide(net, obstacles, s, { ...gas, left: i < 60 }, 1 / 60);
  expect(Math.hypot(s.bike.x - t.x, s.bike.z - t.z)).toBeGreaterThan(5);
});

test("riding on the grass along the road, the camera keeps its distance", () => {
  let close = 0, all = 0;
  for (const side of [-8, 8]) for (let s = 0; s < net.loop.length; s += 1) {
    const { pos, tan } = pointAt(net.loop, s), x = pos.x + tan.z * side, z = pos.z - tan.x * side;
    if (obstacles.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.6)) continue;
    all++;
    if (roomBehind({ x, z }, { x: x - tan.x * 7.5, z: z - tan.z * 7.5 }, layout.tall) < 0.7) close++;
  }
  expect(close / all).toBeLessThan(0.05);
});

test("an area with a machine has no building site left, but is still furnished", () => {
  const bare = createLayout(net), g = reserved[0], on = (l: typeof layout) => l.things.filter((t) => Math.hypot(t.x - g.x, t.z - g.z) < g.r);
  expect(on(bare).some((t) => t.kind === "scaffold")).toBe(true);
  expect(on(layout).some((t) => ["scaffold", "barrier"].includes(t.kind))).toBe(false);
  expect(on(layout).length).toBeGreaterThanOrEqual(14);
  expect(solids.filter((s) => s.owner === "machine")).toHaveLength(Object.keys(machineSolids(en)).length);
});

test("machines stand on level ground, facing the road", () => {
  for (const g of reserved) {
    const heights = Array.from({ length: 60 }, (_, i) => rideHeight(net, g.x + ((i % 5) * 3) * Math.cos(i), g.z + ((i % 5) * 3) * Math.sin(i)));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.05);
    const road = net.nearestOn("loop", g.x, g.z).pos, d = Math.hypot(road.x - g.x, road.z - g.z);
    expect((Math.sin(g.turn) * (road.x - g.x) + Math.cos(g.turn) * (road.z - g.z)) / d).toBeGreaterThan(0.85);
  }
});

test("nothing bulky stands between the road and a machine", () => {
  for (const g of reserved) for (const t of things) {
    const dx = t.x - g.x, dz = t.z - g.z, d = Math.hypot(dx, dz);
    if (d < g.r && ["crates", "logs", "cart"].includes(t.kind)) expect((Math.sin(g.turn) * dx + Math.cos(g.turn) * dz) / d, t.kind).toBeLessThan(0.65);
  }
});
