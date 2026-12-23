import { describe, expect, test } from "vitest";
import { POST_POSE } from "@/world/workshop/courier/addresses";
import { START_LINE } from "@/world/workshop/race/course";
import { rideHeight } from "@/world/workshop/island";
import { AREAS } from "@/world/workshop/net";
import { worldStore } from "@/world/store";
import type { TalkerId } from "@/world/workshop/talks";
import { RAMPS } from "@/world/workshop/ramps";
import { carsOf } from "@/world/workshop/traffic/trains";
import { robotAt } from "@/world/workshop/traffic/robots";
import { advance, beginCourier, beginFlow, beginRace, createRideRef, endCourier, endRace, endTalk, play, rampsOut, ring, teleport } from "./ride-ref";

test("the bell wakes the machine nearby, and only that one", () => {
  const ride = createRideRef();
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  ring(ride);
  expect(ride.show).toMatchObject({ skills: 0, experience: 1, projects: 0, education: 0, contact: 0 });
});

test("the bell never starts a game, only the show nearby", () => {
  for (const [x, z, key] of [[START_LINE.x, START_LINE.z, null], [AREAS[1].x + 3, AREAS[1].z, "skills"], [POST_POSE.x, POST_POSE.z, "contact"]] as const) {
    const ride = createRideRef();
    teleport(ride, x, z, 0);
    ring(ride);
    expect(ride).toMatchObject({ race: null, courier: null, flow: null });
    if (key) expect(ride.show[key]).toBe(1);
  }
});

test("starting a game offers nothing away from the places to play", () => {
  const ride = createRideRef(), before = ride.show;
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  expect(play(ride)).toBeNull();
  expect(ride.show).toEqual(before);
});

test("far from every machine the bell only rings", () => {
  const ride = createRideRef(), before = ride.show;
  teleport(ride, 0, -30, 0);
  ring(ride);
  expect(ride.show).toEqual(before);
});

const HANDS = { gas: false, brake: false, left: false, right: false, boost: false };
const go = (ride: ReturnType<typeof createRideRef>, seconds: number, keys: Partial<typeof HANDS> = {}) => {
  for (let t = 0; t < seconds; t += 1 / 30) advance(ride, { ...HANDS, ...keys }, 1 / 30);
};

test("trains and robots get about, and a train cannot be ridden through", () => {
  const ride = createRideRef(), was = ride.trains.map((t) => t.s), at = ride.robots.map((r) => r.at);
  go(ride, 5);
  ride.trains.forEach((t, i) => expect(t.s).toBeGreaterThan(was[i] + 10));
  expect(ride.robots.some((r, i) => Math.abs(r.at - at[i]) > 1)).toBe(true);
  const [engine, wagon] = carsOf(ride.net, ride.trains[1]), side = engine.turn - Math.PI / 2;
  teleport(ride, wagon.x - Math.sin(side) * 4, wagon.z - Math.cos(side) * 4, side);
  go(ride, 0.9, { gas: true });
  for (const c of carsOf(ride.net, ride.trains[1])) expect(Math.hypot(c.x - ride.state.bike.x, c.z - ride.state.bike.z)).toBeGreaterThan(1);
});

test("the trains stand aside for the race and the Post Run, and go on afterwards", () => {
  for (const [begin, end] of [[beginRace, endRace], [beginCourier, endCourier]] as const) {
    const ride = createRideRef();
    begin(ride);
    const stood = ride.trains.map((t) => t.s);
    go(ride, 2);
    expect(ride.trains.map((t) => t.s)).toEqual(stood);
    for (const t of ride.trains) for (const c of carsOf(ride.net, t)) expect(Math.abs(ride.net.nearestOn("loop", c.x, c.z).lateral)).toBeGreaterThan(6.6);
    end(ride);
    go(ride, 3);
    ride.trains.forEach((t, i) => expect(t.s).toBeGreaterThan(stood[i]));
  }
});

test("the main gate opens for a train, and shuts behind it", () => {
  const ride = createRideRef(), gate = ride.net.nearestOn("loop", AREAS[0].x, AREAS[0].z).s, [t] = ride.trains;
  teleport(ride, 0, 124, 0);
  ride.trains.splice(1);
  t.s = gate - 9;
  go(ride, 1.5);
  expect(ride.state.gateOpen).toBe(1);
  go(ride, 14);
  expect(ride.state.gateOpen).toBe(0);
});

test("a robot nearby greets the bell", () => {
  const ride = createRideRef(), { x, z } = robotAt(ride.robots[4]);
  teleport(ride, x + 6, z, 0);
  ring(ride);
  expect(ride.robots[4].greet).toBeGreaterThan(0);
});

test("residents are solid for the visitor, greet the bell, and stay out of races", () => {
  const ride = createRideRef(), v = ride.villagers.find((w) => w.does === "stand" && w.solid)!;
  teleport(ride, v.x + 3, v.z, -Math.PI / 2);
  ring(ride);
  expect(v.greet).toBeGreaterThan(0);
  let near = Infinity;
  for (let i = 0; i < 90; i++) {
    advance(ride, { gas: true, brake: false, left: false, right: false, boost: false }, 1 / 60);
    near = Math.min(near, Math.hypot(ride.state.bike.x - v.x, ride.state.bike.z - v.z));
  }
  expect(near).toBeGreaterThan(0.7);
  beginRace(ride);
  for (let i = 0; i < 300; i++) advance(ride, { gas: false, brake: false, left: false, right: false, boost: false }, 1 / 30);
  for (const w of ride.villagers) if (w.does === "walk") expect(Math.abs(ride.net.nearest(w.x, w.z).lateral)).toBeGreaterThan(8);
});

test("the ramps are there for a race only", () => {
  const ride = createRideRef(), r = RAMPS[0], none = { gas: false, brake: false, left: false, right: false, boost: false };
  const over = () => {
    let most = 0;
    teleport(ride, r.x - Math.sin(r.turn) * 12, r.z - Math.cos(r.turn) * 12, r.turn);
    for (let i = 0; i < 240; i++) {
      advance(ride, { ...none, gas: true }, 1 / 60);
      most = Math.max(most, ride.state.y - rideHeight(ride.net, ride.state.bike.x, ride.state.bike.z));
    }
    return most;
  };
  expect(rampsOut(ride)).toBe(false);
  expect(over()).toBeLessThan(0.02);
  beginRace(ride);
  for (let i = 0; i < 300; i++) advance(ride, none, 1 / 60);
  expect(rampsOut(ride)).toBe(true);
  expect(over()).toBeGreaterThan(0.9);
  // Given up on top of a ramp, the bike comes down softly.
  teleport(ride, r.x - Math.sin(r.turn), r.z - Math.cos(r.turn), r.turn);
  for (let i = 0; i < 30; i++) advance(ride, none, 1 / 60);
  const high = ride.state.y;
  endRace(ride);
  advance(ride, none, 1 / 60);
  expect(rampsOut(ride)).toBe(false);
  expect(high - ride.state.y).toBeLessThan(0.2);
  expect(over()).toBeLessThan(0.02);
  beginCourier(ride);
  expect(rampsOut(ride)).toBe(false);
});

test("the trains wait beside the road for as long as the ramps are out", () => {
  const ride = createRideRef(), none = { gas: false, brake: false, left: false, right: false, boost: false }, went = () => ride.trains.map((t) => t.s);
  beginRace(ride);
  advance(ride, none, 1 / 60);
  ride.race = { phase: "over", seconds: 90, medal: null, record: false, gap: null, place: 2, left: 9 };
  const before = went();
  for (let i = 0; i < 120; i++) advance(ride, none, 1 / 60);
  expect(rampsOut(ride)).toBe(true);
  expect(went()).toEqual(before);
  endRace(ride);
  for (let i = 0; i < 120; i++) advance(ride, none, 1 / 60);
  went().forEach((s, i) => expect(s).toBeGreaterThan(before[i]));
});

describe("talking to a resident", () => {
  const none = { gas: false, brake: false, left: false, right: false, boost: false };
  /** Next to somebody who has something to tell. */
  const beside = (who: TalkerId) => {
    const ride = createRideRef(), v = ride.villagers.find((w) => w.look === who)!;
    teleport(ride, v.x + Math.sin(v.heading) * 2.2, v.z + Math.cos(v.heading) * 2.2, v.heading);
    advance(ride, none, 1 / 60);
    return { ride, v };
  };

  test("Enter starts it, goes on, and ends it after the last sentence", () => {
    const { ride } = beside("student");
    expect(ride.talker).toBe("student");
    worldStore.openCard("skills");
    expect(play(ride)).toBe("talk");
    expect(ride.talk).toEqual({ who: "student", line: 0 });
    // The two never cover each other.
    expect(worldStore.getState().card).toBeNull();
    play(ride);
    play(ride);
    expect(ride.talk).toEqual({ who: "student", line: 2 });
    expect(play(ride)).toBe("talk");
    expect(ride.talk).toBeNull();
    expect(ride.met.has("student")).toBe(true);
    // And once more from the start.
    play(ride);
    expect(ride.talk).toEqual({ who: "student", line: 0 });
  });

  test("they turn to the visitor for as long as it lasts", () => {
    const { ride, v } = beside("banker"), home = v.heading;
    teleport(ride, v.x + Math.sin(home + 1.2) * 2.2, v.z + Math.cos(home + 1.2) * 2.2, 0);
    advance(ride, none, 1 / 60);
    play(ride);
    for (let i = 0; i < 300; i++) advance(ride, none, 1 / 60);
    expect(v.heading).toBeCloseTo(home + 1.2, 1);
    endTalk(ride);
    teleport(ride, 0, -100, 0);
    for (let i = 0; i < 300; i++) advance(ride, none, 1 / 60);
    expect(v.heading).toBeCloseTo(home, 1);
  });

  test("walking away ends it, and so does a game or an area card", () => {
    const { ride, v } = beside("tea");
    play(ride);
    teleport(ride, v.x + Math.sin(v.heading) * 6, v.z + Math.cos(v.heading) * 6, 0);
    advance(ride, none, 1 / 60);
    expect(ride.talk).toBeNull();
    expect(ride.talker).toBeNull();
    for (const game of [beginRace, beginCourier, beginFlow]) {
      const { ride: r } = beside("cleaner");
      play(r);
      expect(r.talk).not.toBeNull();
      game(r);
      expect(r.talk).toBeNull();
      advance(r, none, 1 / 60);
      expect(r.talker).toBeNull();
      expect(play(r)).toBeNull();
    }
  });
});
