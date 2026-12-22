// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { groundHeight, onBridge, shoreDistance, WATER_LEVEL } from "./island";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { MILL, millSpot } from "./mill";
import { createNet } from "./net";
import { pointAt } from "./road";

const net = createNet(), mill = millSpot(net);
/** A spot on the mill, `a` along the wheel's axle and `b` toward its door. */
const at = (a: number, b: number) => ({ x: mill.x + Math.cos(mill.turn) * a + Math.sin(mill.turn) * b, z: mill.z - Math.sin(mill.turn) * a + Math.cos(mill.turn) * b });

test("the mill's wheel dips into the lake while its house stands on land", () => {
  const wheel = at(MILL.wheel.x, 0), axle = mill.y + MILL.wheel.y;
  expect(shoreDistance(wheel.x, wheel.z)).toBeLessThan(0);
  expect(axle - MILL.wheel.r).toBeLessThan(WATER_LEVEL - 0.25);
  expect(axle - MILL.wheel.r).toBeGreaterThan(WATER_LEVEL - 0.9);
  expect(shoreDistance(mill.x, mill.z)).toBeGreaterThan(1);
  // Its stone foot reaches into the ground at every corner.
  for (const a of [-2.6, 2.6]) for (const b of [-2.3, 2.3]) {
    const c = at(a, b);
    expect(groundHeight(net, c.x, c.z)).toBeGreaterThan(mill.y - 2.6);
    expect(groundHeight(net, c.x, c.z)).toBeLessThan(mill.y + 0.7);
  }
});

test("the mill can be seen from the bridge, and stands clear of it", () => {
  let nearest = Infinity;
  for (let s = 0; s < net.bridge.length; s += 2) {
    const { pos } = pointAt(net.bridge, s);
    if (onBridge(net, pos.x, pos.z)) nearest = Math.min(nearest, Math.hypot(pos.x - mill.x, pos.z - mill.z));
  }
  expect(nearest).toBeGreaterThan(16);
  expect(nearest).toBeLessThan(50);
});

test("nothing else stands in the mill, and it stops the bike", () => {
  const { things, solids } = createLayout(net, machineSolids(en));
  for (const t of things) expect(Math.hypot(t.x - mill.x, t.z - mill.z), t.kind).toBeGreaterThan(4.5);
  expect(solids.filter((s) => s.owner === "mill")).toHaveLength(1);
});
