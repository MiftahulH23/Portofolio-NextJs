// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { createNet } from "../net";
import { RAMP, rampHeight, RAMPS } from "../ramps";
import { GATE_POSTS } from "../ride";
import { pointAt } from "../road";
import { CAR, carsOf, createTrains, park, solidsOf, stepTrains, type Train, TRAINS } from "./trains";

const net = createNet(), layout = createLayout(net, machineSolids(en)), FAR = { x: 900, z: 900, v: 0 };
const fresh = () => createTrains(net);
const run = (trains: Train[], seconds: number, bike = FAR, away = false, each?: (t: Train[]) => void) => {
  let rang = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    rang += stepTrains(net, trains, bike, 1 / 30, away) ? 1 : 0;
    each?.(trains);
  }
  return rang;
};
const inFront = (t: Train, by: number) => {
  const { pos, tan } = pointAt(net.loop, t.s + by), l = Math.hypot(tan.x, tan.z);
  return { x: pos.x + (tan.z / l) * t.side, z: pos.z - (tan.x / l) * t.side, v: 0 };
};

test("four trains of an engine and two wagons keep to the left, facing the way they go", () => {
  const trains = fresh();
  expect(trains).toHaveLength(TRAINS);
  for (const t of trains) {
    const cars = carsOf(net, t);
    expect(cars).toHaveLength(3);
    for (const c of cars) {
      const { lateral, tan } = net.nearestOn("loop", c.x, c.z);
      expect(lateral).toBeCloseTo(3, 0);
      expect(Math.sin(c.turn) * tan.x + Math.cos(c.turn) * tan.z).toBeGreaterThan(0.95);
    }
    for (let i = 1; i < 3; i++) expect(Math.hypot(cars[i].x - cars[i - 1].x, cars[i].z - cars[i - 1].z)).toBeCloseTo(CAR.gap, 0);
  }
});

test("a whole lap stays on the road, off the ramps, apart from each other and clear of everything solid", () => {
  const trains = fresh(), from = trains.map((t) => t.s), solid = [...layout.obstacles.circles, ...GATE_POSTS];
  let last = trains.map((t) => carsOf(net, t));
  run(trains, net.loop.length / 4.4, FAR, false, () => {
    const now = trains.map((t) => carsOf(net, t));
    now.forEach((cars, k) => cars.forEach((c, i) => {
      expect(Math.abs(net.nearestOn("loop", c.x, c.z).lateral)).toBeLessThan(5.2);
      for (const side of [-0.7, 0.7]) for (const along of [-1.2, 1.2]) expect(rampHeight(c.x + Math.cos(c.turn) * side + Math.sin(c.turn) * along, c.z - Math.sin(c.turn) * side + Math.cos(c.turn) * along)).toBe(0);
      // No jumps, sideways or on the spot.
      expect(Math.hypot(c.x - last[k][i].x, c.z - last[k][i].z)).toBeLessThan(0.35);
      expect(Math.abs(Math.sin(c.turn - last[k][i].turn))).toBeLessThan(0.06);
    }));
    last = now;
  });
  for (const c of trains.flatMap((t) => solidsOf(net, t))) for (const o of solid) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(c.r + o.r);
  trains.forEach((t, i) => expect(t.s - from[i]).toBeGreaterThan(net.loop.length * 0.95));
  expect(RAMPS.length * RAMP.long).toBeGreaterThan(0);
}, 20_000);

test("a rider in the way stops the train, which rings, and goes round one who stays", () => {
  const trains = fresh(), t = trains[0], bike = inFront(t, 14), start = t.s;
  expect(run(trains, 4, bike)).toBe(1);
  expect(t.v).toBeLessThan(0.3);
  expect(t.s).toBeLessThan(start + 12);
  let nearest = Infinity;
  run(trains, 14, bike, false, () => carsOf(net, t).forEach((c) => (nearest = Math.min(nearest, Math.hypot(c.x - bike.x, c.z - bike.z)))));
  expect(t.s).toBeGreaterThan(start + 30);
  expect(nearest).toBeGreaterThan(1.3);
  expect(t.side).toBeCloseTo(3, 0);
});

test("nobody can hold up the trains for good, wherever they stand", () => {
  for (let s = 0; s < net.loop.length; s += 23) for (const side of [-4, -2, 0, 2, 3, 4.5]) {
    const [t] = createTrains(net), { pos, tan } = pointAt(net.loop, s), l = Math.hypot(tan.x, tan.z);
    Object.assign(t, { s: s - 20, trail: t.trail.map(() => t.side) });
    run([t], 22, { x: pos.x + (tan.z / l) * side, z: pos.z - (tan.x / l) * side, v: 0 });
    expect(t.s, `${s} ${side}`).toBeGreaterThan(s + 8);
  }
}, 20_000);

test("a train behind another waits its turn", () => {
  const trains = fresh().slice(0, 2);
  Object.assign(trains[1], { s: trains[0].s - 24 });
  run(trains, 6, inFront(trains[0], 7));
  expect(trains[0].s - trains[1].s).toBeGreaterThan(CAR.gap * 3);
});

test("for a game they stand beside the road, clear of everything, and come back after it", () => {
  const trains = fresh();
  run(trains, 37);
  park(net, layout, trains);
  const stood = trains.map((t) => t.s);
  run(trains, 5, FAR, true);
  expect(trains.map((t) => t.s)).toEqual(stood);
  for (const t of trains) for (const c of solidsOf(net, t)) {
    expect(Math.abs(net.nearestOn("loop", c.x, c.z).lateral) - c.r).toBeGreaterThan(5.9);
    expect(Math.abs(net.nearestOn("bridge", c.x, c.z).lateral) - c.r).toBeGreaterThan(5.9);
    for (const o of [...layout.obstacles.circles, ...GATE_POSTS]) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(c.r + o.r);
  }
  expect(new Set(stood).size).toBe(TRAINS);
  run(trains, 12);
  trains.forEach((t, i) => {
    expect(t.s).toBeGreaterThan(stood[i] + 20);
    expect(Math.abs(t.side)).toBeLessThan(5);
  });
});
