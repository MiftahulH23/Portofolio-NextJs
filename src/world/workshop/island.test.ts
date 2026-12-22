// @vitest-environment node
import { expect, test } from "vitest";
import { groundHeight, MACHINE, onBridge, rideHeight, shoreDistance, WATER_LEVEL } from "./island";
import { createNet } from "./net";
import { pointAt } from "./road";

const net = createNet();

test("the ground is level with the road across its whole width", () => {
  for (let s = 0; s < net.loop.length; s += 20) {
    const { pos, tan } = pointAt(net.loop, s);
    for (const side of [-5.9, 0, 5.9]) expect(Math.abs(groundHeight(net, pos.x + tan.z * side, pos.z - tan.x * side) - pos.y), `s ${s}`).toBeLessThan(0.08);
  }
});

test("riding the whole loop and the bridge, height never steps", () => {
  for (const road of [net.loop, net.bridge]) {
    let last: number | null = null;
    for (let s = 0; s < road.length; s += 0.1) {
      const { pos } = pointAt(road, s), y = rideHeight(net, pos.x, pos.z);
      if (last !== null) expect(Math.abs(y - last), `s ${s.toFixed(1)}`).toBeLessThan(0.03);
      last = y;
    }
  }
});

test("driving off the road anywhere is smooth", () => {
  for (let x = -190; x <= 190; x += 2) for (let z = -190; z <= 190; z += 2) {
    if (shoreDistance(x, z) < 1) continue;
    const y = groundHeight(net, x, z);
    expect(Math.abs(groundHeight(net, x + 0.25, z) - y), `${x},${z}`).toBeLessThan(0.2);
    expect(Math.abs(groundHeight(net, x, z + 0.25) - y), `${x},${z}`).toBeLessThan(0.2);
  }
});

test("the lake and the sea are below the water, the land by the road is not", () => {
  for (const [x, z] of [[0, 6], [30, 20], [230, 0], [0, -230], [-160, 160]]) expect(groundHeight(net, x, z)).toBeLessThan(WATER_LEVEL - 0.5);
  for (const { pos } of net.loop.samples) expect(shoreDistance(pos.x, pos.z)).toBeGreaterThan(24);
});

test("the deck starts without a step, across its whole width", () => {
  for (const side of [-5.1, 0, 5.1]) {
    let last: number | null = null;
    for (let s = 0; s < net.bridge.length; s += 0.1) {
      const { pos, tan } = pointAt(net.bridge, s), y = rideHeight(net, pos.x + tan.z * side, pos.z - tan.x * side);
      if (last !== null) expect(Math.abs(y - last), `side ${side}, s ${s.toFixed(1)}`).toBeLessThan(0.08);
      last = y;
    }
  }
});

test("the bridge clears the water at its middle and keeps away from the machine", () => {
  const mid = pointAt(net.bridge, net.bridge.length / 2).pos;
  expect(onBridge(net, mid.x, mid.z)).not.toBeNull();
  expect(rideHeight(net, mid.x, mid.z) - WATER_LEVEL).toBeGreaterThan(2);
  for (const { pos } of net.bridge.samples) expect(Math.hypot(pos.x - MACHINE.x, pos.z - MACHINE.z)).toBeGreaterThan(MACHINE.r + 30);
  expect(onBridge(net, 112, -60)).toBeNull();
});
