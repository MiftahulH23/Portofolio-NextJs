// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { addressesOf, POST_POSE } from "./courier/addresses";
import { groundHeight, onBridge, shoreDistance } from "./island";
import { createLayout } from "./layout";
import { AREAS, beside, createNet } from "./net";
import { machineSolids } from "./machines";
import { START_LINE } from "./race/course";
import { createRobots, ROBOT } from "./traffic/robots";
import { carsOf, createTrains, park } from "./traffic/trains";
import { from, pavementGap, PAVEMENT, YARD, scootersOf } from "./village";
import { WALKER_RADIUS } from "./walk";

const net = createNet(), layout = createLayout(net, machineSolids(en)), { village, things, solids } = layout, away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const mosque = village.buildings.find((b) => b.kind === "mosque")!;

test("the industry has gone, and every house is still there", () => {
  expect(things.filter((t) => ["factory", "crane", "pipes"].includes(t.kind))).toEqual([]);
  const houses = things.filter((t) => t.kind === "house");
  expect(houses).toHaveLength(21);
  expect(addressesOf(net, layout)).toHaveLength(21);
  expect(houses.filter((t) => t.stilts).length).toBeGreaterThanOrEqual(8);
  expect(houses.filter((t) => t.stilts).length).toBeLessThanOrEqual(12);
});

test("the mosque stands between the road and the lake, in sight from the bridge", () => {
  expect(village.buildings.map((b) => b.kind).sort()).toEqual(["coffee", "guardPost", "mosque", "stall", "teaCart", "truck"]);
  expect(Math.hypot(mosque.x, mosque.z)).toBeLessThan(Math.hypot(net.nearestOn("loop", mosque.x, mosque.z).pos.x, net.nearestOn("loop", mosque.x, mosque.z).pos.z));
  const from = net.bridge.samples.map((s) => s.pos).find((p) => onBridge(net, p.x, p.z))!;
  for (const { owner, circles } of solids) if (owner !== "village" && owner !== "bench" && owner !== "lamp") for (const c of circles) {
    const dx = mosque.x - from.x, dz = mosque.z - from.z, k = ((c.x - from.x) * dx + (c.z - from.z) * dz) / (dx * dx + dz * dz);
    if (k > 0 && k < 0.8) expect(Math.hypot(from.x + dx * k - c.x, from.z + dz * k - c.z), owner).toBeGreaterThan(c.r);
  }
});

test("buildings stand on level ground, off the roads and the shore, turned to the road", () => {
  for (const b of village.buildings) for (const c of b.circles) {
    expect(Math.abs(groundHeight(net, c.x, c.z) - groundHeight(net, b.x, b.z)), b.kind).toBeLessThan(b.kind === "teaCart" ? 0.35 : 0.12);
    expect(Math.abs(net.nearest(c.x, c.z).lateral) - c.r).toBeGreaterThan(8);
    expect(shoreDistance(c.x, c.z) - c.r).toBeGreaterThan(4);
  }
});

test("levelling the plots leaves the road as it was", () => {
  const s0 = net.nearestOn("loop", mosque.x, mosque.z).s;
  for (let s = s0 - 40; s <= s0 + 40; s++) for (const side of [-6, -3, 0, 3, 6]) {
    const p = beside(net, "loop", s, side || 0.001);
    if (Math.abs(net.nearestOn("bridge", p.x, p.z).lateral) < 14) continue;
    expect(Math.abs(groundHeight(net, p.x, p.z) - net.nearestOn("loop", p.x, p.z).pos.y), `${s} ${side}`).toBeLessThan(0.02);
  }
});

test("no game starts in the mosque's yard, and nothing else stands there", () => {
  for (const at of [START_LINE, POST_POSE, AREAS[1]]) expect(away(at, mosque)).toBeGreaterThan(YARD + 12);
  for (const { owner, circles } of solids) if (owner !== "village") for (const c of circles) expect(away(c, mosque) - c.r, owner).toBeGreaterThan(YARD);
});

test("nobody walks through the mosque's walls, its washing place or its minaret", () => {
  const inside = (left: number, ahead: number) => {
    const p = from(mosque, left, ahead);
    return mosque.circles.some((c) => away(c, p) < c.r + WALKER_RADIUS);
  };
  for (const [left, ahead] of [[0, 0], [4.4, 0], [-4.4, 0], [0, 6.3], [3.6, 5.6], [-3.6, 5.6], [0, -4.6], [6, -2.2], [5.4, -3.8], [-5, -5], [-3.8, -5.1], [2.2, -4.4]]) expect(inside(left, ahead), `${left}, ${ahead}`).toBe(true);
  expect(inside(0, 7.4)).toBe(false);
});

test("the stall's benches and the stairs of the stilt houses are solid too", () => {
  const stall = village.buildings.find((b) => b.kind === "stall")!, all = solids.flatMap((s) => s.circles);
  for (const [left, ahead] of [[-1.5, 1.77], [0, 1.77], [1.5, 1.77], [-2, -1.6], [2, -1.6], [0, 0.45], [2.25, 1.9], [-2.25, 1.9]]) {
    const p = from(stall, left, ahead);
    expect(stall.circles.some((c) => away(c, p) < c.r + WALKER_RADIUS), `${left}, ${ahead}`).toBe(true);
  }
  for (const t of things.filter((h) => h.stilts)) for (const left of [-0.6, 0, 0.6]) {
    const p = from(t, left * t.scale, 4 * t.scale);
    expect(all.some((c) => away(c, p) < c.r)).toBe(true);
  }
});

test("there is pavement on both sides of the centre and near every area", () => {
  const junction = net.bridge.samples[0].pos, near = (p: { x: number; z: number }, d: number) => village.pavements.filter((w) => w.points.some((q) => away(p, q) < d));
  expect(near(junction, 22).length).toBeGreaterThanOrEqual(3);
  for (const a of AREAS) expect(near(a, 30).length, a.key).toBeGreaterThanOrEqual(1);
});

test("pavements can be walked from end to end, off the road and clear of robots, trains and arches", () => {
  const trains = createTrains(net);
  park(net, layout, trains);
  const cars = trains.flatMap((t) => carsOf(net, t)), beats = createRobots(net, layout).flatMap((r) => r.path);
  for (const { points } of village.pavements) for (const [i, p] of points.entries()) {
    // A point for every metre of road lies further apart on the outside of a bend; a break would be 2 or more.
    if (i) expect(away(p, points[i - 1])).toBeLessThan(2);
    expect(Math.abs(net.nearest(p.x, p.z).lateral)).toBeGreaterThan(6 + PAVEMENT / 2 + 0.3);
    expect(solids.filter(({ owner, circles }) => circles.some((c) => away(c, p) - c.r <= (owner === "village" ? WALKER_RADIUS : PAVEMENT / 2)))).toEqual([]);
    expect(cars.filter((c) => away(c, p) <= 1.6)).toEqual([]);
    expect(beats.filter((b) => away(b, p) <= PAVEMENT / 2 + ROBOT.r)).toEqual([]);
  }
});

test("the gap to a pavement is measured to its middle line", () => {
  const { points } = village.pavements[0], p = points[3];
  expect(pavementGap(village.pavements, p.x, p.z)).toBeCloseTo(0, 5);
  expect(pavementGap(village.pavements, 0, 0)).toBeGreaterThan(40);
});

test("whoever rides up to a stilt house finds room before its stairs", () => {
  for (const t of things.filter((h) => h.stilts)) {
    const x = t.x + Math.sin(t.turn) * 5.6 * t.scale, z = t.z + Math.cos(t.turn) * 5.6 * t.scale;
    for (const { circles } of solids) for (const c of circles) expect(Math.hypot(c.x - x, c.z - z) - c.r).toBeGreaterThan(0.6);
  }
});

test("scooters are parked beside the stall and the mosque, clear of everything else", () => {
  const { buildings, pavements } = layout.village, parked = scootersOf(buildings);
  expect(parked).toHaveLength(4);
  for (const p of parked) {
    expect(Math.abs(net.nearest(p.x, p.z).lateral)).toBeGreaterThan(8);
    expect(pavementGap(pavements, p.x, p.z)).toBeGreaterThan(1.1);
    // One circle is its own.
    expect(layout.obstacles.circles.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 0.35)).toHaveLength(1);
  }
});
