// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { rideHeight } from "../island";
import { AREAS, createNet } from "../net";
import { GATE_POSTS } from "../ride";
import { createRobots, hail, type Robot, robotAt, stepRobots } from "./robots";

const net = createNet(), layout = createLayout(net, machineSolids(en)), FAR = { x: 900, z: 900 };
const run = (robots: Robot[], seconds: number, bike = FAR, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    stepRobots(robots, bike, 1 / 30);
    each?.();
  }
};

test("each area has a robot that goes up and down beside the road, clear of everything", () => {
  const robots = createRobots(net, layout), seen = robots.map(() => ({ lo: Infinity, hi: -Infinity }));
  expect(robots).toHaveLength(AREAS.length);
  run(robots, 60, FAR, () => robots.forEach((r, i) => {
    const p = robotAt(r);
    seen[i] = { lo: Math.min(seen[i].lo, r.at), hi: Math.max(seen[i].hi, r.at) };
    expect(Math.hypot(p.x - AREAS[i].x, p.z - AREAS[i].z)).toBeLessThan(45);
    expect(Math.abs(net.nearest(p.x, p.z).lateral)).toBeGreaterThan(6.4);
    for (const o of [...layout.obstacles.circles, ...GATE_POSTS]) if (Math.abs(o.x - p.x) < 3) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThan(o.r + 0.42);
    expect(p.y).toBeCloseTo(rideHeight(net, p.x, p.z), 1);
  }));
  for (const { lo, hi } of seen) expect(hi - lo).toBeGreaterThan(9);
}, 20_000);

test("it waits while the bike is near, and goes on after", () => {
  const robots = createRobots(net, layout), r = robots[2];
  run(robots, 1);
  const { x, z } = robotAt(r), was = r.at;
  run(robots, 5, { x: x + 1.5, z });
  expect(Math.abs(r.at - was)).toBeLessThan(0.5);
  run(robots, 6);
  expect(Math.abs(r.at - was)).toBeGreaterThan(1);
});

test("the bell makes a robot nearby turn its lantern to the rider and blink, for a while", () => {
  const robots = createRobots(net, layout), r = robots[1], { x, z } = robotAt(r), bike = { x: x + 5, z: z + 5 };
  hail(robots, bike);
  expect(robots.filter((o) => o.greet > 0)).toEqual([r]);
  run(robots, 1, bike);
  const { turn } = robotAt(r), look = turn + r.look;
  expect(Math.sin(look)).toBeCloseTo(Math.SQRT1_2, 1);
  expect(Math.cos(look)).toBeCloseTo(Math.SQRT1_2, 1);
  run(robots, 5, bike);
  expect(r.greet).toBe(0);
  expect(Math.abs(r.look)).toBeLessThan(0.05);
});
