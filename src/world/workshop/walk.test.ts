// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import type { BikeInput } from "../bike";
import { createBike } from "../bike";
import { mulberry32 } from "../random";
import { onBridge, rideHeight, shoreDistance } from "./island";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { createRide, gateSolids, MAIN_GATE, type Obstacles } from "./ride";
import { pointAt } from "./road";
import { bikeSpotNear, spotBeside, stepWalk, WALKER_RADIUS, type Walker } from "./walk";

const DT = 1 / 30, idle: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };
const { net } = createRide(), layout = createLayout(net, machineSolids(en)), SHUT: Obstacles = { rects: [], circles: [...layout.obstacles.circles, ...gateSolids(0)] };
const at = (x: number, z: number, heading = 0): Walker => ({ x, y: rideHeight(net, x, z), z, heading, v: 0, phase: 0 });
const clear = (p: { x: number; z: number }, r: number, { circles }: Obstacles = SHUT) => circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) >= c.r + r - 1e-4);
const dry = (p: { x: number; z: number }) => onBridge(net, p.x, p.z) || shoreDistance(p.x, p.z) > 2.5;

function onLand(rnd: () => number) {
  for (;;) {
    const p = { x: (rnd() - 0.5) * 420, z: (rnd() - 0.5) * 420 };
    if (shoreDistance(p.x, p.z) > 4 && clear(p, WALKER_RADIUS)) return p;
  }
}
const go = (w: Walker, input: Partial<BikeInput>, seconds: number, obstacles: Obstacles = { rects: [], circles: [] }) => {
  for (let t = 0; t < seconds; t += DT) w = stepWalk(net, obstacles, w, { ...idle, ...input }, DT);
  return w;
};

test("walks at 2.2, runs at 5 and steps back more slowly, on every stretch of the loop", () => {
  for (let s = 5; s < net.loop.length; s += 40) {
    const { pos, tan } = pointAt(net.loop, s), w = at(pos.x, pos.z, Math.atan2(tan.x, tan.z));
    expect(go(w, { gas: true }, 1).v).toBeCloseTo(2.2, 1);
    expect(go(w, { gas: true, boost: true }, 1).v).toBeCloseTo(5, 1);
    expect(go(w, { brake: true }, 1).v).toBeCloseTo(-1.3, 1);
    expect(go(go(w, { gas: true }, 1), {}, 1).v).toBe(0);
  }
});

test("turns on the spot", () => {
  const { pos } = pointAt(net.loop, 40), w = go(at(pos.x, pos.z), { left: true }, 0.5);
  expect(w.heading).toBeGreaterThan(0.8);
  expect(Math.hypot(w.x - pos.x, w.z - pos.z)).toBeCloseTo(0);
});

test("wandering about never ends in the water, in anything solid or through the shut gate", () => {
  const rnd = mulberry32(5);
  for (let n = 0; n < 40; n++) {
    const p = onLand(rnd);
    let w = at(p.x, p.z, rnd() * 6), input = idle;
    for (let i = 0; i < 15 / DT; i++) {
      if (i % 30 === 0) input = { gas: rnd() < 0.85, brake: false, boost: rnd() < 0.6, left: rnd() < 0.2, right: rnd() < 0.2 };
      w = stepWalk(net, SHUT, w, input, DT);
      expect(clear(w, WALKER_RADIUS), `${w.x}, ${w.z}`).toBe(true);
      expect(dry(w), `${w.x}, ${w.z}`).toBeTruthy();
    }
  }
  // Ten minutes of walking: more than the usual 5 s while the other suites run beside it.
}, 20000);

test("the shut gate holds a runner", () => {
  const f = { x: Math.sin(MAIN_GATE.yaw), z: Math.cos(MAIN_GATE.yaw) };
  for (let across = -6; across <= 6; across += 1.5) {
    const w = go(at(MAIN_GATE.x - f.x * 5 + f.z * across, MAIN_GATE.z - f.z * 5 - f.x * across, MAIN_GATE.yaw), { gas: true, boost: true }, 4, SHUT);
    expect((w.x - MAIN_GATE.x) * f.x + (w.z - MAIN_GATE.z) * f.z).toBeLessThan(0);
  }
});

test("there is room to get off all along the roads", () => {
  for (const id of ["loop", "bridge"] as const) {
    for (let s = 1; s < net[id].length; s += 5) {
      const { pos, tan } = pointAt(net[id], s), spot = spotBeside(net, layout.obstacles, createBike(pos.x, pos.z, Math.atan2(tan.x, tan.z)));
      expect(spot, `${id} ${s}`).not.toBeNull();
      expect(clear(spot!, WALKER_RADIUS, layout.obstacles) && dry(spot!)).toBeTruthy();
      expect(Math.hypot(spot!.x - pos.x, spot!.z - pos.z)).toBeLessThan(2.5);
    }
  }
});

test("boxed in, there is nowhere to get off", () => {
  const { pos } = pointAt(net.loop, 40), circles = Array.from({ length: 24 }, (_, i) => ({ x: pos.x + Math.sin(i * 0.262) * 1.3, z: pos.z + Math.cos(i * 0.262) * 1.3, r: 0.6 }));
  expect(spotBeside(net, { rects: [], circles }, createBike(pos.x, pos.z, 0))).toBeNull();
});

test("the bike finds a free spot near a walker anywhere on land", () => {
  const rnd = mulberry32(9);
  for (let n = 0; n < 40; n++) {
    const w = onLand(rnd), spot = bikeSpotNear(net, SHUT, at(w.x, w.z, 1));
    expect(spot, `${w.x}, ${w.z}`).not.toBeNull();
    expect(clear(spot!, 0.6) && dry(spot!)).toBeTruthy();
    expect(Math.hypot(spot!.x - w.x, spot!.z - w.z)).toBeLessThan(8);
  }
});
