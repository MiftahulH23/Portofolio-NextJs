// @vitest-environment node
import { expect, test } from "vitest";
import { createBike, stepBike, type BikeInput } from "../bike";
import { gatePose } from "./gate-motion";
import { nearestOnRoad, type RoadPath } from "./road";
import { createSlice, gradePower, SLICE_GATE, SLICE_START, stepSlice, type SliceState } from "./slice";
import { heightAt } from "./terrain";

const DT = 1 / 60;
const idle: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };
const gas: BikeInput = { ...idle, gas: true };

function run(road: RoadPath, s: SliceState, input: BikeInput, seconds: number, each?: (s: SliceState, prev: SliceState) => void) {
  for (let i = 0; i < seconds / DT; i++) {
    const next = stepSlice(road, s, input, DT);
    each?.(next, s);
    s = next;
  }
  return s;
}
const place = (s: SliceState, x: number, z: number, heading: number): SliceState => ({ ...s, bike: createBike(x, z, heading) });
/** Points the bike along the road, or back down it. */
function onRoad(road: RoadPath, s: SliceState, x: number, z: number, back = false) {
  const { tan, pos } = nearestOnRoad(road, x, z);
  return place(s, pos.x, pos.z, Math.atan2(tan.x, tan.z) + (back ? Math.PI : 0));
}
function cruise(power: number, boost = false) {
  let b = createBike(0, 0, 0);
  for (let i = 0; i < 40 / DT; i++) b = stepBike(b, { ...gas, boost }, DT, power);
  return b.v;
}

test("a 10% climb costs at most 20% of top speed, and never stalls", () => {
  for (const boost of [false, true]) {
    const ratio = cruise(gradePower(0.1), boost) / cruise(1, boost);
    expect(ratio).toBeGreaterThanOrEqual(0.8);
    expect(ratio).toBeLessThan(0.9);
  }
});

test("a 10% descent adds at most 15%", () => {
  for (const boost of [false, true]) {
    const ratio = cruise(gradePower(-0.1), boost) / cruise(1, boost);
    expect(ratio).toBeGreaterThan(1.05);
    expect(ratio).toBeLessThanOrEqual(1.15);
  }
});

test("no part of the road is steeper than 10%", () => {
  const { road } = createSlice();
  for (const { pos } of road.samples) expect(Math.abs(nearestOnRoad(road, pos.x, pos.z).grade)).toBeLessThanOrEqual(0.1);
});

test("riding along the road reaches the top", () => {
  const { road, state } = createSlice();
  let s = state;
  for (let i = 0; i < 30 / DT; i++) {
    const hit = nearestOnRoad(road, s.bike.x, s.bike.z);
    const want = Math.atan2(hit.tan.x, hit.tan.z) - hit.lateral * 0.08;
    const turn = Math.atan2(Math.sin(want - s.bike.heading), Math.cos(want - s.bike.heading));
    s = stepSlice(road, s, { ...gas, left: turn > 0.03, right: turn < -0.03 }, DT);
  }
  expect(s.y).toBeGreaterThan(5.5);
});

test("parked on the climb without input, the bike stays put", () => {
  const { road, state } = createSlice();
  const start = onRoad(road, state, 38, 80);
  const end = run(road, start, idle, 5);
  expect(Math.hypot(end.bike.x - start.bike.x, end.bike.z - start.bike.z)).toBeLessThan(0.01);
  expect(end.y).toBeGreaterThan(2);
});

test("a 30 second frame gap moves the bike less than 2 units and keeps it on the ground", () => {
  const { road, state } = createSlice();
  const moving = run(road, onRoad(road, state, 26, 72), gas, 1);
  const after = stepSlice(road, moving, gas, 30);
  expect(Math.hypot(after.bike.x - moving.bike.x, after.bike.z - moving.bike.z)).toBeLessThan(2);
  expect(after.y).toBeCloseTo(heightAt(road, after.bike.x, after.bike.z), 5);
});

test.each([
  ["the start", 0, 0, Math.PI],
  ["the far end", 100, 100, Math.PI / 2],
  ["the left side", 4, 30, Math.PI / 2],
  ["the right side", -4, 30, -Math.PI / 2],
])("holding gas against %s stays inside without jitter", (_, x, z, heading) => {
  const { road, state } = createSlice();
  let steps = 0;
  run(road, place(state, x, z, heading), gas, 10, (s, prev) => {
    const hit = nearestOnRoad(road, s.bike.x, s.bike.z);
    expect(Math.abs(hit.lateral)).toBeLessThanOrEqual(14.05);
    expect(hit.s).toBeGreaterThanOrEqual(1.95);
    expect(hit.s).toBeLessThanOrEqual(road.length - 1.95);
    if (++steps > 540) expect(Math.hypot(s.bike.x - prev.bike.x, s.bike.z - prev.bike.z)).toBeLessThan(0.6);
  });
});

test("the rider can steer away from the side instead of sticking to it", () => {
  const { road, state } = createSlice();
  const pinned = run(road, place(state, 10, 30, 0.35), gas, 3);
  const away = run(road, pinned, { ...gas, right: true }, 2);
  expect(Math.abs(nearestOnRoad(road, away.bike.x, away.bike.z).lateral)).toBeLessThan(13);
});

test("turning around on the climb counts as downhill", () => {
  const { road, state } = createSlice();
  const up = run(road, onRoad(road, state, 38, 80), idle, 1).pitch;
  const down = run(road, onRoad(road, state, 38, 80, true), idle, 1).pitch;
  expect(up).toBeLessThan(-0.03);
  expect(down).toBeGreaterThan(0.03);
});

test("grass is slower than the road", () => {
  const { road, state } = createSlice();
  const paved = run(road, place(state, 0, 30, 0), gas, 1.5).bike.v;
  const grass = run(road, place(state, 11, 30, 0), gas, 1.5).bike.v;
  expect(grass).toBeLessThan(paved * 0.8);
});

test("the gate opens on approach and closes after leaving", () => {
  const { road, state } = createSlice();
  const at = (z: number, s: SliceState) => run(road, place(s, 0, z, 0), idle, 1.5);
  expect(state.gateOpen).toBe(0);
  const near = at(SLICE_GATE.z - 14, state);
  expect(near.gateOpen).toBe(1);
  expect(run(road, place(near, 0, SLICE_GATE.z - 20, 0), idle, 1.5).gateOpen).toBe(1);
  expect(run(road, onRoad(road, near, 50, 88), idle, 1.5).gateOpen).toBe(0);
});

test("the gate posts block the bike", () => {
  const { road, state } = createSlice();
  let closest = Infinity;
  run(road, place(state, 7.2, SLICE_GATE.z - 8, 0), gas, 4, (s) => {
    closest = Math.min(closest, Math.hypot(s.bike.x - 7.2, s.bike.z - SLICE_GATE.z));
  });
  expect(closest).toBeGreaterThanOrEqual(1.49);
});

test("the ride starts on the road before the gate", () => {
  const { state } = createSlice();
  expect(state.bike).toMatchObject({ x: SLICE_START.x, z: SLICE_START.z, heading: SLICE_START.heading, v: 0 });
});

test.each([
  ["toward the hill", -9, 0],
  ["back from the hill", 60, 1],
])("sprinting %s, the rider never meets a door leaf", (_, z, back) => {
  const { road, state } = createSlice();
  const LEAF = 6.4, HINGE = 6.5;
  for (const offset of [-3.5, 0, 3.5]) {
    const at = nearestOnRoad(road, back ? 18 : 0, z);
    let s: SliceState = place(state, at.pos.x + offset, at.pos.z, 0), closest = Infinity;
    s = { ...s, bike: { ...s.bike, heading: Math.atan2(at.tan.x, at.tan.z) + (back ? Math.PI : 0), v: 32 } };
    for (let i = 0; i < 5 / DT; i++) {
      const hit = nearestOnRoad(road, s.bike.x, s.bike.z);
      const want = Math.atan2(hit.tan.x, hit.tan.z) + (back ? Math.PI : 0) - (back ? -1 : 1) * (hit.lateral - offset) * 0.08;
      const turn = Math.atan2(Math.sin(want - s.bike.heading), Math.cos(want - s.bike.heading));
      s = stepSlice(road, s, { ...gas, boost: true, left: turn > 0.03, right: turn < -0.03 }, DT);
      const { door } = gatePose(s.gateOpen, false);
      for (const side of [-1, 1]) for (let r = 0; r <= LEAF; r += 0.4) {
        closest = Math.min(closest, Math.hypot(s.bike.x - side * (HINGE - r * Math.cos(door)), s.bike.z - SLICE_GATE.z - r * Math.sin(door)));
      }
    }
    expect(closest, `offset ${offset}`).toBeGreaterThan(0.6);
  }
});

test("across the bank beside the raised road, both wheels stay on the ground", () => {
  const { road, state } = createSlice();
  const { pos, tan } = nearestOnRoad(road, 78, 96);
  for (const out of [8, 10, 12]) for (const way of [0, Math.PI]) {
    const heading = Math.atan2(tan.z, -tan.x) + way;
    const { bike: b, y, pitch } = run(road, place(state, pos.x + tan.z * out, pos.z - tan.x * out, heading), idle, 1.5);
    for (const wheel of [-0.62, 0.62]) {
      const ground = heightAt(road, b.x + Math.sin(heading) * wheel, b.z + Math.cos(heading) * wheel);
      expect(Math.abs(y - Math.sin(pitch) * wheel - ground), `${out} out`).toBeLessThan(0.08);
    }
  }
});

test.each([
  ["far end", 100, 100, Math.PI / 2],
  ["start", 0, 0, Math.PI],
  ["side", 10, 30, Math.PI / 2],
])("pinned head-on at the %s, gas and a turn get the rider away", (_, x, z, heading) => {
  const { road, state } = createSlice();
  const pinned = run(road, place(state, x, z, heading), gas, 4);
  const away = run(road, pinned, { ...gas, left: true }, 3);
  expect(Math.hypot(away.bike.x - pinned.bike.x, away.bike.z - pinned.bike.z)).toBeGreaterThan(4);
});

test("riding onto the grass slows the bike without a jolt", () => {
  const { road, state } = createSlice();
  let s = place(state, 0, 0, 0.45);
  s = { ...s, bike: { ...s.bike, v: 25 } };
  run(road, s, { ...gas, boost: true }, 0.9, (next, prev) => expect(prev.bike.v - next.bike.v).toBeLessThan(0.6));
});
