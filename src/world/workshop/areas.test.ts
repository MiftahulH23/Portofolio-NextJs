// @vitest-environment node
import { expect, test } from "vitest";
import type { BikeInput } from "../bike";
import { worldStore } from "../store";
import { AREA_LINES, asleep, createAreaTracker, hears, SHOW_SECONDS, stepLife, stepShow, workshopStore } from "./areas";
import { AREAS, type AreaKey } from "./net";
import { createLayout } from "./layout";
import { createRide, stepRide, type RideState } from "./ride";
import { pointAt } from "./road";

const { net, state } = createRide();
const gas: BikeInput = { gas: true, brake: false, left: false, right: false, boost: false };

/** Rides past an area's line from `from` to `to` units along it. */
function pass(tracker: ReturnType<typeof createAreaTracker>, i: number, from: number, to: number, across = 0) {
  const a = AREA_LINES[i], out: AreaKey[] = [], step = 0.3 * Math.sign(to - from);
  for (let d = from; Math.abs(d - to) > 0.2; d += step) {
    const key = tracker.update(a.x + a.dx * d + a.dz * across, a.z + a.dz * d - a.dx * across);
    if (key) out.push(key);
  }
  return out;
}

test("the lines lie on the areas, across the road", () => {
  expect(AREA_LINES.map((a) => a.key)).toEqual(AREAS.map((a) => a.key));
  for (const a of AREA_LINES) {
    const { tan } = net.nearestOn("loop", a.x, a.z);
    expect(Math.hypot(a.dx, a.dz)).toBeCloseTo(1, 6);
    expect(a.dx * tan.x + a.dz * tan.z).toBeGreaterThan(0.999);
  }
});

test("crossing an area line opens its card once, in both directions", () => {
  const t = createAreaTracker();
  AREA_LINES.forEach((a, i) => {
    expect(pass(t, i, -10, 10, 4)).toEqual([a.key]);
    expect(pass(t, i, 10, -10, -5.5)).toEqual([a.key]);
    expect(pass(t, i, -10, 10, 14)).toEqual([]);
  });
});

test("standing on the line or weaving across it does not reopen the card", () => {
  const t = createAreaTracker(), a = AREA_LINES[1];
  expect(pass(t, 1, -10, 0)).toEqual(["skills"]);
  for (let i = 0; i < 200; i++) expect(t.update(a.x + a.dx * 2.2 * Math.sin(i), a.z + a.dz * 2.2 * Math.sin(i))).toBeNull();
});

test("an autopilot lap opens all six cards in the order 1 2 3 4 6 5", () => {
  const t = createAreaTracker(), { obstacles } = createLayout(net), seen: number[] = [];
  let s: RideState = state;
  for (let i = 0; i < 80 * 60 && seen.length < 6; i++) {
    const hit = net.nearestOn("loop", s.bike.x, s.bike.z), aim = pointAt(net.loop, hit.s + 4 + s.bike.v * 0.35).pos;
    const want = Math.atan2(aim.x - s.bike.x, aim.z - s.bike.z) - s.bike.heading, turn = Math.atan2(Math.sin(want), Math.cos(want));
    s = stepRide(net, obstacles, s, { ...gas, left: turn > 0.03, right: turn < -0.03 }, 1 / 60);
    const key = t.update(s.bike.x, s.bike.z);
    if (key) seen.push(AREAS.find((a) => a.key === key)!.index + 1);
  }
  expect(seen).toEqual([1, 2, 3, 4, 6, 5]);
});

test("a machine wakes within 45, sleeps past 60 and does not flicker in between", () => {
  const a = AREAS[1], stay = (life: ReturnType<typeof asleep>, d: number, seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) life = stepLife(life, a.x + d, a.z, 1 / 60);
    return life;
  };
  expect(stay(asleep(), 52, 3).skills).toBe(0);
  const half = stay(asleep(), 44, 0.6);
  expect(half.skills).toBeGreaterThan(0.4);
  expect(half.skills).toBeLessThan(0.56);
  const awake = stay(half, 44, 2);
  expect(awake.skills).toBe(1);
  expect(stay(awake, 52, 5).skills).toBe(1);
  expect(stay(awake, 61, 3).skills).toBe(0);
  let life = awake;
  for (let i = 0; i < 300; i++) {
    life = stepLife(life, a.x + 45 + 3 * Math.sin(i), a.z, 1 / 60);
    expect(life.skills).toBe(1);
  }
  expect(awake.education).toBe(0);
});

test("visiting areas here leaves the city's visited gates alone", () => {
  workshopStore.enterGate("skills");
  expect(workshopStore.getState().visited).toEqual(["skills"]);
  expect(worldStore.getState().visited).toEqual([]);
  expect(worldStore.getState().card).toBeNull();
});

test("the machine nearby is the one to play, and none from afar", () => {
  const { x, z } = AREAS[1];
  expect(hears(x + 20, z)).toBe("skills");
  expect(hears(x, z + 33)).toBe("skills");
  expect(hears(x, z + 36)).toBeNull();
  expect(hears(0, 0)).toBeNull();
  // The main gate already opens by itself, so it has nothing to show.
  expect(hears(AREAS[0].x, AREAS[0].z)).toBeNull();
});

test("a show runs its course once and ends exactly at rest", () => {
  let show = { ...asleep(), skills: 1 };
  for (let t = 0; t < SHOW_SECONDS / 2; t += 0.05) show = stepShow(show, 0.05);
  expect(show.skills).toBeCloseTo(0.5, 1);
  for (let t = 0; t < SHOW_SECONDS; t += 0.05) show = stepShow(show, 0.05);
  expect(show).toEqual(asleep());
  expect(stepShow(show, 0.05)).toBe(show);
});
