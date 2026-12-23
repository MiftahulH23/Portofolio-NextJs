// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { addressesOf } from "./courier/addresses";
import { createLayout } from "./layout";
import { groundHeight } from "./island";
import { inPlot } from "./fields";
import { machineSolids } from "./machines";
import { createNet } from "./net";
import { PAVEMENT, pavementGap } from "./village";
import { createVillagers, greetVillagers, stepVillagers, type Villager, VILLAGER_RADIUS, villagerSolids } from "./villagers";
import { WALKER_RADIUS } from "./walk";

const net = createNet(), layout = createLayout(net, machineSolids(en)), DT = 1 / 30, FAR = { x: 0, z: 0 };
const people = () => createVillagers(net, layout), away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (all: Villager[], seconds: number, visitor: { x: number; z: number }, others: { x: number; z: number }[] = [], each?: () => void) => {
  for (let t = 0; t < seconds; t += DT) {
    stepVillagers(all, visitor, others, DT);
    each?.();
  }
};
const walkers = (all: Villager[]) => all.filter((v) => v.does === "walk");
const ahead = (v: Villager, d: number) => ({ x: v.x + Math.sin(v.heading) * d, z: v.z + Math.cos(v.heading) * d });

test("a village full of people: some walk, some stand, some sit, some work", () => {
  const all = people(), count = (does: Villager["does"]) => all.filter((v) => v.does === does).length;
  expect(all.length).toBeLessThanOrEqual(20);
  expect(count("direct")).toBe(1);
  expect(all.length).toBeGreaterThanOrEqual(15);
  expect(count("walk")).toBeGreaterThanOrEqual(4);
  expect(count("stand")).toBeGreaterThanOrEqual(4);
  expect(count("sit")).toBeGreaterThanOrEqual(1);
  expect(count("work")).toBeGreaterThanOrEqual(2);
  expect(new Set(all.map((v) => v.look)).size).toBe(all.length);
});

test("ten minutes of walking stays on the pavement, off everything solid and out of each other's way", () => {
  const all = people(), from = walkers(all).map((v) => ({ x: v.x, z: v.z })), most = from.map(() => 0);
  let worst = 0, close = Infinity, hit = 0, road = Infinity, n = 0;
  const circles = layout.solids.flatMap((s) => s.circles);
  run(all, 600, FAR, [], () => {
    if (n++ % 6) return;
    walkers(all).forEach((v, i) => {
      most[i] = Math.max(most[i], away(v, from[i]));
      worst = Math.max(worst, pavementGap(layout.village.pavements, v.x, v.z));
      road = Math.min(road, Math.abs(net.nearest(v.x, v.z).lateral));
      if (circles.some((c) => away(c, v) < c.r + VILLAGER_RADIUS)) hit++;
      for (const w of all) if (w !== v) close = Math.min(close, away(v, w));
    });
  });
  expect(worst).toBeLessThan(PAVEMENT / 2 - VILLAGER_RADIUS);
  expect(road).toBeGreaterThan(8);
  expect(hit).toBe(0);
  expect(close).toBeGreaterThan(2 * VILLAGER_RADIUS + 0.3);
  expect(Math.min(...most)).toBeGreaterThan(5);
});

test("someone in the way is waited for, and walked away from when they stay", () => {
  const all = people();
  run(all, 3, FAR);
  const v = walkers(all).find((w) => w.v > 0.5)!, me = ahead(v, 3), began = { x: v.x, z: v.z };
  let least = Infinity;
  run(all, 4, me, [], () => (least = Math.min(least, away(v, me))));
  expect(least).toBeGreaterThan(VILLAGER_RADIUS + WALKER_RADIUS + 0.2);
  run(all, 14, me, [], () => (least = Math.min(least, away(v, me))));
  expect(least).toBeGreaterThan(VILLAGER_RADIUS + WALKER_RADIUS + 0.2);
  expect(away(v, began)).toBeGreaterThan(1.5);
});

test("a bike left on the pavement is not walked through, and nobody is stuck between it and the visitor for good", () => {
  const all = people();
  run(all, 3, FAR);
  const v = walkers(all).find((w) => w.v > 0.5)!, bike = ahead(v, 3), me = ahead(v, -3);
  let least = Infinity;
  run(all, 20, me, [bike], () => (least = Math.min(least, away(v, bike), away(v, me))));
  expect(least).toBeGreaterThan(VILLAGER_RADIUS + WALKER_RADIUS + 0.2);
  const at = { x: v.x, z: v.z };
  let far = 0;
  run(all, 20, FAR, [], () => (far = Math.max(far, away(v, at))));
  expect(far).toBeGreaterThan(5);
});

test("whoever plants rice stands in the mud of a plot, everybody else on firm ground", () => {
  const all = people(), planter = all.find((v) => v.look === "planter")!;
  expect(inPlot(planter.x, planter.z)).toBe(true);
  expect(groundHeight(net, planter.x, planter.z) - planter.y).toBeGreaterThan(0.3);
  for (const v of all) if (v !== planter) expect(inPlot(v.x, v.z), v.look).toBe(false);
});

test("the bell turns the heads of those near, who wave; then they go on", () => {
  const all = people(), v = walkers(all)[0], me = { x: v.x + 5, z: v.z + 5 };
  greetVillagers(all, me);
  expect(v.greet).toBeGreaterThan(0);
  for (const w of all) if (away(w, me) > 25) expect(w.greet).toBe(0);
  run(all, 1.2, me);
  const to = Math.atan2(me.x - v.x, me.z - v.z), off = v.heading + v.turn - to;
  expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.4);
  expect(v.v).toBeLessThan(0.1);
  run(all, 8, FAR);
  expect(v.greet).toBe(0);
  expect(v.v).toBeGreaterThan(0.3);
});

test("those who sit or stand keep their places, and look at who comes by", () => {
  const all = people(), still = all.filter((v) => v.does !== "walk"), before = still.map((v) => [v.x, v.z]);
  const s = all.find((v) => v.does === "sit")!, heading = s.heading, me = { x: s.x + Math.sin(heading + 0.7) * 3, z: s.z + Math.cos(heading + 0.7) * 3 };
  greetVillagers(all, me);
  run(all, 2, me);
  expect(still.map((v) => [v.x, v.z])).toEqual(before);
  expect(s.heading).toBe(heading);
  expect(s.turn).toBeCloseTo(0.7, 1);
});

test("with less motion wanted everybody stays where they are and only turns their head", () => {
  const all = people(), before = all.map((v) => [v.x, v.z, v.heading, v.phase]), me = { x: all[0].x + 2, z: all[0].z + 2 };
  greetVillagers(all, me);
  for (let i = 0; i < 90; i++) stepVillagers(all, me, [], DT, true);
  expect(all.map((v) => [v.x, v.z, v.heading, v.phase])).toEqual(before);
});

test("nobody stands where parcels are handed over, and those within a building are not in the way twice", () => {
  const all = people();
  for (const a of addressesOf(net, layout)) for (const v of all) expect(away(a, v)).toBeGreaterThan(1.5);
  expect(villagerSolids(all, all[0], 500).length).toBe(all.filter((v) => v.solid).length);
  expect(villagerSolids(all, { x: 500, z: 500 }, 12)).toEqual([]);
  for (const v of all) if (v.solid) expect(layout.solids.flatMap((s) => s.circles).some((c) => away(c, v) < c.r + VILLAGER_RADIUS)).toBe(false);
});
