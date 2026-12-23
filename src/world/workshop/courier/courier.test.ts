// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { createNet } from "../net";
import { createRide, stepRide } from "../ride";
import { addressesOf, greedyOf, HAND_OVER, PARCELS, POST_POSE, roadDistance, roundOf, tourOf, wayTo } from "./addresses";
import { type Courier, SPARE, startCourier, stepCourier, tired } from "./courier";
import { createLog } from "./log";

const net = createNet(), layout = createLayout(net, machineSolids(en)), all = addressesOf(net, layout);
const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

test("every address can be reached without touching anything", () => {
  expect(all.length).toBeGreaterThanOrEqual(15);
  for (const a of all) for (const c of layout.obstacles.circles) expect(Math.hypot(c.x - a.x, c.z - a.z) - c.r).toBeGreaterThan(1);
});

test("the way by road takes the bridge when that is shorter", () => {
  const lap = net.loop.length, a = { road: "loop", s: 10 } as const, half = { road: "loop", s: 10 + lap / 2 } as const;
  expect(roadDistance(net, a, { road: "loop", s: lap - 10 })).toBeCloseTo(20);
  expect(roadDistance(net, a, a)).toBe(0);
  const [from, to] = [0, net.bridge.samples.length - 1].map((i) => net.nearestOn("loop", net.bridge.samples[i].pos.x, net.bridge.samples[i].pos.z).s);
  expect(roadDistance(net, { road: "loop", s: from }, { road: "loop", s: to })).toBeCloseTo(net.bridge.length, 0);
  expect(roadDistance(net, a, half)).toBeLessThanOrEqual(lap / 2);
  expect(roadDistance(net, a, half)).toBeCloseTo(roadDistance(net, half, a));
});

test("a round has five different addresses, spread out, and the same seed gives the same ones", () => {
  for (const seed of seeds) {
    const { stops } = roundOf(net, all, seed);
    expect(stops).toHaveLength(PARCELS);
    stops.forEach((a, i) => stops.slice(i + 1).forEach((b) => expect(roadDistance(net, a, b)).toBeGreaterThan(40)));
    expect(roundOf(net, all, seed).stops).toEqual(stops);
  }
  expect(new Set(seeds.map((s) => JSON.stringify(roundOf(net, all, s).stops))).size).toBe(seeds.length);
});

test("the tour is no longer than taking the stops as they come", () => {
  const { stops } = roundOf(net, all, 3), tour = tourOf(net, stops);
  let asDrawn = roadDistance(net, POST_POSE, stops[0]);
  for (let i = 1; i < stops.length; i++) asDrawn += roadDistance(net, stops[i - 1], stops[i]);
  expect([...tour.order].sort()).toEqual([0, 1, 2, 3, 4]);
  expect(tour.length).toBeLessThanOrEqual(asDrawn);
});

const round = roundOf(net, all, 1), log = () => createLog(null);
const at = (x: number, z: number, v = 10) => ({ x, z, v, air: 0, sprinting: false });
const far = at(0, 0);
const off = (l = log()) => stepCourier(startCourier(round), far, 1 / 60, l)!;

test("the clock waits until the rider sets off", () => {
  let c: Courier | null = startCourier(round);
  for (let i = 0; i < 600; i++) c = stepCourier(c, at(POST_POSE.x, POST_POSE.z, 0), 1 / 60, log());
  expect(c).toMatchObject({ phase: "plan", left: round.limit });
  expect(stepCourier(c, at(POST_POSE.x, POST_POSE.z, 2), 1 / 60, log())).toMatchObject({ phase: "running" });
});

test("parcels are handed over in any order, each only once", () => {
  let c = off();
  for (const i of [3, 0, 3]) c = stepCourier(c, at(round.stops[i].x + HAND_OVER - 0.2, round.stops[i].z), 1 / 60, log())!;
  expect(c).toMatchObject({ phase: "running", done: [true, false, false, true, false] });
  c = stepCourier(c, at(round.stops[1].x + HAND_OVER + 0.2, round.stops[1].z), 1 / 60, log())!;
  expect(c.done[1]).toBe(false);
});

const deliver = (c: Courier, l = log()) => round.stops.reduce((now, s) => stepCourier(now, at(s.x, s.z), 1 / 60, l)!, c);

test("the fifth parcel wins and the time left is kept when it is the most so far", () => {
  const l = log(), first = deliver(off(l), l);
  expect(first).toMatchObject({ phase: "over", won: true, record: true });
  expect(l.get()).toEqual({ best: first.left, spare: true });
  const slow = deliver({ ...off(l), left: SPARE - 5 }, l);
  expect(slow).toMatchObject({ won: true, record: false });
  expect(l.get()).toEqual({ best: first.left, spare: true });
});

test("without 15 seconds to spare the second goal stays open", () => {
  const l = log();
  deliver({ ...off(l), left: SPARE - 5 }, l);
  expect(l.get().best).toBeGreaterThan(0);
  expect(l.get().spare).toBe(false);
});

test("the round is lost when the time runs out, but not when the last parcel arrives with it", () => {
  const l = log(), late = stepCourier({ ...off(l), left: 0.01 }, far, 1 / 60, l);
  expect(late).toMatchObject({ phase: "over", won: false, left: 0 });
  expect(l.get().best).toBeNull();
  const s = round.stops[4], just = stepCourier({ ...off(l), left: 0.01, done: [true, true, true, true, false] }, at(s.x, s.z), 1 / 60, l);
  expect(just).toMatchObject({ phase: "over", won: true });
});

test("a pause of the page does not eat the time", () => {
  const c = off();
  expect(c.left - stepCourier(c, far, 30, log())!.left).toBeLessThan(0.1);
});

test("sprinting uses strength up, and spent legs cannot sprint", () => {
  let c = off();
  for (let i = 0; i < 330; i++) c = stepCourier(c, { ...far, sprinting: true }, 1 / 60, log())!;
  expect(c.spent).toBe(true);
  const keys = { gas: true, brake: false, left: false, right: false, boost: true };
  expect(tired(c, keys).boost).toBe(false);
  expect(tired(off(), keys).boost).toBe(true);
});

test("the log survives a visit, and broken or missing storage does no harm", () => {
  const kept = new Map<string, string>(), shelf = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  createLog(shelf).won(20);
  expect(createLog(shelf).get()).toEqual({ best: 20, spare: true });
  for (const bad of ["{", "null", '{"best":"x"}', '{"best":-3}']) {
    kept.forEach((_, k) => kept.set(k, bad));
    expect(createLog(shelf).get()).toEqual({ best: null, spare: false });
  }
  const closed = createLog(() => { throw new Error("no storage"); });
  closed.won(4);
  expect(closed.get().best).toBe(4);
});

/** Rides the shortest tour. `sprint` is how much strength it keeps back, or null to never sprint. */
function computer(seed: number, sprint: number | null, order?: number[]) {
  const r = roundOf(net, all, seed), dt = 1 / 60, { state } = createRide(), route = order ?? tourOf(net, r.stops).order;
  let s = { ...state, y: POST_POSE.y, bike: { ...state.bike, x: POST_POSE.x, z: POST_POSE.z, heading: POST_POSE.heading } }, c: Courier = startCourier(r);
  for (let i = 0; i < 300 / dt && c.phase !== "over"; i++) {
    const goal = r.stops[route.find((k) => !c.done[k])!], { x, z, heading, v } = s.bike, aim = wayTo(net, { x, z }, goal, 5 + v * 0.45);
    const want = Math.atan2(aim.x - x, aim.z - z) - heading, turn = Math.atan2(Math.sin(want), Math.cos(want));
    const keys = tired(c, { gas: true, brake: Math.abs(turn) > 0.55 && v > 9, left: turn > 0.03, right: turn < -0.03, boost: sprint !== null && Math.abs(turn) < 0.3 && c.energy > sprint });
    s = stepRide(net, layout.obstacles, s, keys, dt, true);
    c = stepCourier(c, { x: s.bike.x, z: s.bike.z, v: s.bike.v, air: s.air, sprinting: keys.boost }, dt, log())!;
  }
  return c;
}

test.each(seeds)("round %i can be won with time to spare, and without sprinting by the shortest way", (seed) => {
  const good = computer(seed, 0.15), calm = computer(seed, null);
  expect(good).toMatchObject({ phase: "over", won: true });
  expect(good.left).toBeGreaterThan(SPARE);
  expect(calm).toMatchObject({ phase: "over", won: true });
});

test("a poorly chosen order runs out of time", () => {
  const lost = seeds.filter((seed) => {
    const { order } = tourOf(net, roundOf(net, all, seed).stops), jumbled = [order[4], order[0], order[3], order[1], order[2]];
    const c = computer(seed, 0.15, jumbled);
    return c.phase === "over" && !c.won;
  });
  expect(lost.length).toBeGreaterThanOrEqual(6);
}, 20_000);

test("always taking the nearest address next is a clear detour, so the route is worth a thought", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { stops } = roundOf(net, all, seed);
    expect(greedyOf(net, stops) / tourOf(net, stops).length).toBeGreaterThan(1.12);
  }
});
