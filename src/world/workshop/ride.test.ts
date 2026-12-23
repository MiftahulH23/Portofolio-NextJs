// @vitest-environment node
import { expect, test } from "vitest";
import { createBike, stepBike, type BikeInput } from "../bike";
import { mulberry32 } from "../random";
import { createLayout } from "./layout";
import { gatePose } from "./gate-motion";
import { groundHeight, onBridge, overWater, rideHeight, shoreDistance } from "./island";
import { createRide, gradePower, MAIN_GATE, START, stepRide, type Obstacles, type RideState } from "./ride";
import { pointAt } from "./road";
import { RAMP, rampHeight, RAMPS } from "./ramps";
import { AREAS } from "./net";

const DT = 1 / 60;
const idle: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };
const gas: BikeInput = { ...idle, gas: true };
const OPEN: Obstacles = { rects: [], circles: [] };
const { net, state: initial } = createRide();
const step = (s: RideState, input: BikeInput, dt = DT, obstacles = OPEN) => stepRide(net, obstacles, s, input, dt, false, true);

function run(s: RideState, input: BikeInput, seconds: number, each?: (s: RideState, prev: RideState) => void) {
  for (let i = 0; i < seconds / DT; i++) {
    const next = step(s, input);
    each?.(next, s);
    s = next;
  }
  return s;
}
const place = (x: number, z: number, heading: number, v = 0): RideState => ({ ...initial, bike: { ...createBike(x, z, heading), v }, y: rideHeight(net, x, z) });
/** On a road, `side` units to the left, pointing along it or back. */
function onRoad(id: "loop" | "bridge", s: number, back = false, side = 0, v = 0) {
  const { pos, tan } = pointAt(net[id], s);
  return place(pos.x + tan.z * side, pos.z - tan.x * side, Math.atan2(tan.x, tan.z) + (back ? Math.PI : 0), v);
}
/** Steers for a point a little further along the road. */
function steer(s: RideState, id: "loop" | "bridge", back: boolean, input = gas): BikeInput {
  const hit = net.nearestOn(id, s.bike.x, s.bike.z);
  const aim = pointAt(net[id], hit.s + (back ? -1 : 1) * (4 + s.bike.v * 0.35)).pos;
  const want = Math.atan2(aim.x - s.bike.x, aim.z - s.bike.z) - s.bike.heading, turn = Math.atan2(Math.sin(want), Math.cos(want));
  return { ...input, left: turn > 0.03, right: turn < -0.03 };
}
function cruise(power: number, boost = false) {
  let b = createBike(0, 0, 0);
  for (let i = 0; i < 40 / DT; i++) b = stepBike(b, { ...gas, boost }, DT, power);
  return b.v;
}
const moved = (a: RideState, b: RideState) => Math.hypot(a.bike.x - b.bike.x, a.bike.z - b.bike.z);

test("a 10% climb costs at most 20% of top speed, a 10% descent adds at most 15%", () => {
  for (const boost of [false, true]) {
    const flat = cruise(1, boost), up = cruise(gradePower(0.1), boost) / flat, down = cruise(gradePower(-0.1), boost) / flat;
    expect(up).toBeGreaterThanOrEqual(0.8);
    expect(up).toBeLessThan(0.9);
    expect(down).toBeGreaterThan(1.05);
    expect(down).toBeLessThanOrEqual(1.15);
  }
});

test("the ride starts on the road, before the shut gate", () => {
  expect(initial.bike).toMatchObject({ ...START, v: 0 });
  expect(Math.abs(net.nearest(START.x, START.z).lateral)).toBeLessThan(1);
  expect(initial.gateOpen).toBe(0);
  expect(Math.hypot(START.x - MAIN_GATE.x, START.z - MAIN_GATE.z)).toBeGreaterThan(16);
});

test.each([[false], [true]])("a full lap takes 40 to 75 seconds and stays on the road (backwards: %s)", (back) => {
  let s = onRoad("loop", 5, back), travelled = 0, seconds = 0, last = 5, top = 0;
  while (travelled < net.loop.length && seconds < 90) {
    s = step(s, steer(s, "loop", back));
    seconds += DT;
    const hit = net.nearestOn("loop", s.bike.x, s.bike.z), d = hit.s - last;
    travelled += Math.abs(d) > net.loop.length / 2 ? net.loop.length - Math.abs(d) : Math.abs(d);
    last = hit.s;
    top = Math.max(top, s.y);
    expect(Math.abs(hit.lateral)).toBeLessThan(6);
    if (seconds > 3) expect(s.bike.v).toBeGreaterThan(5);
  }
  expect(seconds).toBeGreaterThan(40);
  expect(seconds).toBeLessThan(75);
  expect(top).toBeGreaterThan(13.5);
});

test.each([[false], [true]])("the bridge can be crossed (backwards: %s)", (back) => {
  const end = back ? 8 : net.bridge.length - 8;
  let s = onRoad("bridge", net.bridge.length - end, back), top = 0, seconds = 0;
  while (Math.abs(net.nearestOn("bridge", s.bike.x, s.bike.z).s - end) > 4 && seconds < 40) {
    const next = step(s, steer(s, "bridge", back));
    expect(Math.abs(next.y - s.y)).toBeLessThan(0.12);
    s = next;
    top = Math.max(top, s.y);
    seconds += DT;
  }
  expect(seconds).toBeLessThan(30);
  expect(top).toBeGreaterThan(3.8);
});

test.each([21, 22, 23, 24])("from anywhere on land, no steering reaches the water (seed %i)", { timeout: 20_000 }, (seed) => {
  // One of the runs is on the furnished island, where trees and walls push back as well.
  const r = mulberry32(seed), obstacles = seed === 24 ? createLayout(net).obstacles : OPEN;
  for (let n = 0; n < (seed === 24 ? 25 : 50); n++) {
    let x = 0, z = 0;
    while (shoreDistance(x, z) < 4 || onBridge(net, x, z)) [x, z] = [r() * 380 - 190, r() * 380 - 190];
    let s = place(x, z, r() * 6.3), input = gas;
    for (let i = 0; i < 20 / DT; i++) {
      if (i % 40 === 0) input = { gas: r() < 0.8, brake: r() < 0.25, left: r() < 0.3, right: r() < 0.3, boost: r() < 0.5 };
      const next = step(s, input, DT, obstacles), { bike } = next;
      if (shoreDistance(bike.x, bike.z) < 2.9 && !onBridge(net, bike.x, bike.z)) expect.fail(`in the water at ${bike.x.toFixed(1)}, ${bike.z.toFixed(1)}`);
      if (Math.abs(next.y - s.y) > 0.6) expect.fail(`jumped ${(next.y - s.y).toFixed(2)} at ${bike.x.toFixed(1)}, ${bike.z.toFixed(1)}`);
      if (moved(s, next) > 1.8) expect.fail(`thrown ${moved(s, next).toFixed(2)} at ${bike.x.toFixed(1)}, ${bike.z.toFixed(1)}`);
      s = next;
    }
  }
});

test("scraping along the bridge rail keeps the rider on the deck", () => {
  for (const side of [-1, 1]) {
    let s = onRoad("bridge", net.bridge.length / 2, false, side * 3, 20);
    s = { ...s, bike: { ...s.bike, heading: s.bike.heading + side * 0.5 } };
    run(s, { ...gas, boost: true }, 2, (next, prev) => {
      expect(onBridge(net, next.bike.x, next.bike.z)).not.toBeNull();
      expect(Math.abs(next.y - prev.y)).toBeLessThan(0.3);
    });
  }
});

test("from the beach, the side of the deck cannot be ridden through", () => {
  const s0 = net.bridge.samples.find((p) => shoreDistance(p.pos.x, p.pos.z) < 9)!.s;
  for (const side of [-1, 1]) {
    let s = onRoad("bridge", s0, false, side * 12);
    s = { ...s, bike: { ...s.bike, heading: s.bike.heading - (side * Math.PI) / 2 } };
    run(s, gas, 5, (next) => expect(onBridge(net, next.bike.x, next.bike.z)).toBeNull());
  }
});

test.each([["the lake", 60, 60, -2.4], ["the sea", 165, 0, Math.PI / 2], ["the sea in reverse", 165, 0, -Math.PI / 2]])(
  "pinned against %s, the rider is still and can steer away",
  (_, x, z, heading) => {
    const push = heading < 0 && x > 100 ? { ...idle, brake: true } : gas;
    let s = run(place(x, z, heading), push, 14);
    s = run(s, push, 2, (next, prev) => expect(moved(next, prev)).toBeLessThan(0.1));
    const away = run(s, push === gas ? { ...gas, left: true } : gas, 4);
    expect(moved(away, s)).toBeGreaterThan(4);
  },
);

test("parked on the climb without input, the bike stays put", () => {
  const start = onRoad("loop", 190), end = run(start, idle, 5);
  expect(moved(start, end)).toBeLessThan(0.01);
  expect(end.y).toBeGreaterThan(2);
});

test("a 30 second frame gap moves the bike less than 2 units and keeps it on the ground", () => {
  const moving = run(onRoad("loop", 190), gas, 1), after = step(moving, gas, 30);
  expect(moved(after, moving)).toBeLessThan(2);
  expect(after.y).toBeCloseTo(groundHeight(net, after.bike.x, after.bike.z), 5);
});

test("turning around on the climb counts as downhill", () => {
  expect(run(onRoad("loop", 190), idle, 1).pitch).toBeLessThan(-0.03);
  expect(run(onRoad("loop", 190, true), idle, 1).pitch).toBeGreaterThan(0.03);
});

test("grass is slower than the road, and riding onto it is no jolt", () => {
  const s = net.loop.length - 60;
  const paved = run(onRoad("loop", s), gas, 1.5).bike.v;
  expect(run(onRoad("loop", s, false, 16), gas, 1.5).bike.v).toBeLessThan(paved * 0.8);
  let off = onRoad("loop", s, false, 0, 25);
  off = { ...off, bike: { ...off.bike, heading: off.bike.heading + 0.45 } };
  run(off, { ...gas, boost: true }, 0.9, (next, prev) => expect(prev.bike.v - next.bike.v).toBeLessThan(0.6));
});

const atGate = (along: number, across: number, turn = 0, v = 0) => {
  const f = { x: Math.sin(MAIN_GATE.yaw), z: Math.cos(MAIN_GATE.yaw) };
  return place(MAIN_GATE.x + f.x * along + f.z * across, MAIN_GATE.z + f.z * along - f.x * across, MAIN_GATE.yaw + turn, v);
};
const gateSpace = ({ bike }: RideState) => {
  const f = { x: Math.sin(MAIN_GATE.yaw), z: Math.cos(MAIN_GATE.yaw) }, dx = bike.x - MAIN_GATE.x, dz = bike.z - MAIN_GATE.z;
  return { x: dx * f.z - dz * f.x, z: dx * f.x + dz * f.z };
};
const LEAF = 6.4, HINGE = 6.5;
function leafGap(s: RideState) {
  const { door } = gatePose(s.gateOpen, false), p = gateSpace(s);
  let gap = Infinity;
  for (const side of [-1, 1]) for (let r = 0; r <= LEAF; r += 0.2) gap = Math.min(gap, Math.hypot(p.x - side * (HINGE - r * Math.cos(door)), p.z - r * Math.sin(door)));
  return gap;
}

test("the gate opens on approach, stays while near and closes after leaving", () => {
  const near = run(atGate(-14, 0), idle, 1.5);
  expect(near.gateOpen).toBe(1);
  expect(run({ ...atGate(-20, 0), gateOpen: 1, gateWanted: true }, idle, 1.5).gateOpen).toBe(1);
  expect(run({ ...atGate(-20, 0), gateOpen: 0 }, idle, 1.5).gateOpen).toBe(0);
  expect(run({ ...onRoad("loop", 300), gateOpen: 1, gateWanted: true }, idle, 1.5).gateOpen).toBe(0);
});

test("the gate posts block the bike", () => {
  let closest = Infinity;
  run(atGate(-8, 7.2), gas, 4, (s) => {
    const p = gateSpace(s);
    closest = Math.min(closest, Math.hypot(p.x - 7.2, p.z));
  });
  expect(closest).toBeGreaterThanOrEqual(1.49);
});

test("an open door leaf cannot be ridden through", () => {
  for (const side of [-1, 1]) for (const from of [2.5, 11]) for (const along of [1.5, 3, 4.5, 6]) {
    const start = { ...atGate(along, side * from, side * (from < 6 ? 1 : -1) * (Math.PI / 2)), gateOpen: 1, gateWanted: true };
    run(start, gas, 3, (s) => expect(leafGap(s), `side ${side}, from ${from}, along ${along}`).toBeGreaterThan(0.5));
  }
});

test.each([[false], [true]])("sprinting through the gate, the rider never meets a door leaf (backwards: %s)", (back) => {
  for (const offset of [-3.5, 0, 3.5]) {
    let s = atGate(back ? 45 : -45, offset, back ? Math.PI : 0, 32), closest = Infinity;
    s = { ...s, bike: { ...s.bike, ...(({ pos, tan }) => ({ x: pos.x + tan.z * offset, z: pos.z - tan.x * offset, heading: Math.atan2(tan.x, tan.z) + (back ? Math.PI : 0) }))(net.nearestOn("loop", s.bike.x, s.bike.z)) } };
    for (let i = 0; i < 3 / DT; i++) {
      const hit = net.nearestOn("loop", s.bike.x, s.bike.z);
      const aim = pointAt(net.loop, hit.s + (back ? -14 : 14));
      const want = Math.atan2(aim.pos.x + aim.tan.z * offset - s.bike.x, aim.pos.z - aim.tan.x * offset - s.bike.z) - s.bike.heading;
      const turn = Math.atan2(Math.sin(want), Math.cos(want));
      s = step(s, { ...gas, boost: true, left: turn > 0.03, right: turn < -0.03 });
      closest = Math.min(closest, leafGap(s));
    }
    expect(closest, `offset ${offset}`).toBeGreaterThan(0.75);
  }
});

test("beside the raised road, both wheels stay on the ground", () => {
  for (const out of [8, 11, 14]) for (const way of [0, Math.PI]) {
    const at = onRoad("loop", 330, false, out), heading = at.bike.heading + Math.PI / 2 + way;
    const { bike: b, y, pitch } = run(place(at.bike.x, at.bike.z, heading), idle, 1.5);
    for (const wheel of [-0.62, 0.62]) {
      const ground = groundHeight(net, b.x + Math.sin(heading) * wheel, b.z + Math.cos(heading) * wheel);
      expect(Math.abs(y - Math.sin(pitch) * wheel - ground), `${out} out`).toBeLessThan(0.08);
    }
  }
});

test("grazing the bridge rail guides the bike along instead of stopping it", () => {
  for (const side of [-1, 1]) {
    let s = onRoad("bridge", net.bridge.length / 2 - 30, false, side * 4.5, 16);
    s = { ...s, bike: { ...s.bike, heading: s.bike.heading + side * 0.3 } };
    const end = run(s, gas, 3);
    expect(end.bike.v).toBeGreaterThan(10);
    expect(onBridge(net, end.bike.x, end.bike.z)).not.toBeNull();
  }
});

test("entering the bridge near its edge never snaps the bike sideways", () => {
  const deck = net.bridge.samples.filter((p) => overWater(net.nearestOn("bridge", p.pos.x, p.pos.z)));
  for (const back of [false, true]) for (const side of [-6.3, -5.9, 5.9, 6.3]) {
    const start = back ? deck[deck.length - 1].s + 4 : deck[0].s - 4;
    let last = side, worst = 0;
    run(onRoad("bridge", start, back, side, 14), gas, 1.2, (s) => {
      const { lateral } = net.nearestOn("bridge", s.bike.x, s.bike.z);
      worst = Math.max(worst, Math.abs(lateral - last));
      last = lateral;
    });
    expect(worst, `side ${side}, back ${back}`).toBeLessThan(0.12);
  }
});

test("braking into a bend turns tighter than steering alone, and costs speed", () => {
  const from = place(...flat(), 0, 24), hold = (input: BikeInput) => run(from, input, 0.5);
  const wide = hold({ ...gas, left: true }), tight = hold({ ...gas, left: true, brake: true });
  expect(tight.bike.heading).toBeGreaterThan(wide.bike.heading * 1.4);
  expect(tight.bike.v).toBeLessThan(wide.bike.v - 2);
  expect(tight.bike.v).toBeGreaterThan(12);
});

/** Open level ground beside the drafting table's road, as [x, z]. */
function flat(): [number, number] {
  const { pos } = pointAt(net.loop, 445);
  return [pos.x, pos.z];
}

/** Rides over a ramp from `before` it, at a held speed. */
function overRamp(v: number, seconds = 4) {
  const r = RAMPS[0], f = { x: Math.sin(r.turn), z: Math.cos(r.turn) }, seen: RideState[] = [];
  run(place(r.x - f.x * 12, r.z - f.z * 12, r.turn, v), gas, seconds, (s) => seen.push(s));
  return seen;
}

test("a fast rider flies off a ramp and lands again", () => {
  const seen = overRamp(24), aloft = seen.filter((s) => s.air > 0);
  expect(aloft.length * DT).toBeGreaterThan(0.5);
  expect(aloft.length * DT).toBeLessThan(1.6);
  expect(Math.max(...aloft.map((s) => s.air))).toBeGreaterThan(1);
  expect(seen.at(-1)).toMatchObject({ air: 0, rise: 0 });
  // The way up and down is smooth, except for the landing itself.
  expect(Math.max(...seen.map((s, i) => (i ? Math.abs(s.y - seen[i - 1].y) : 0)))).toBeLessThan(0.3);
});

test("a slow rider rolls over a ramp without leaving it", () => {
  const seen = overRamp(3, 6);
  expect(seen.some((s) => s.y > rideHeight(net, s.bike.x, s.bike.z) + 0.8)).toBe(true);
  expect(seen.slice(0, 60).every((s) => s.air === 0)).toBe(true);
});

test("the wheels never leave the road where there is no ramp", () => {
  let s = onRoad("loop", 300, false, 0, 20);
  s = run(s, gas, 0);
  for (let i = 0; i < 60 * 60; i++) {
    s = step(s, steer(s, "loop", false, { ...gas, boost: true }));
    if (rampHeight(s.bike.x, s.bike.z) > 0) continue;
    if (s.air > 0 && RAMPS.every((r) => Math.hypot(r.x - s.bike.x, r.z - s.bike.z) > 60)) throw new Error("flew");
  }
});

test("ramps fill one lane and leave the other free, away from bends and area lines", () => {
  for (const r of RAMPS) {
    const hit = net.nearest(r.x, r.z);
    expect(Math.abs(hit.lateral) + RAMP.half).toBeLessThan(5.6);
    expect(Math.abs(hit.lateral) - RAMP.half).toBeGreaterThan(0.4);
    expect(AREAS.every((a) => Math.hypot(a.x - r.x, a.z - r.z) > 18)).toBe(true);
  }
});

test("the gate can be held open", () => {
  let s: RideState = place(...flat(), 0);
  for (let i = 0; i < 60; i++) s = stepRide(net, OPEN, s, idle, DT, true);
  expect(s.gateOpen).toBe(1);
});
