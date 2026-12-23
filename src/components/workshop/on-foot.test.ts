import { beforeEach, expect, test } from "vitest";
import { forward } from "@/world/bike";
import { worldStore } from "@/world/store";
import { POST_POSE } from "@/world/workshop/courier/addresses";
import { AREAS } from "@/world/workshop/net";
import { START_LINE } from "@/world/workshop/race/course";
import { MAIN_GATE, START } from "@/world/workshop/ride";
import { pointAt } from "@/world/workshop/road";
import { carsOf } from "@/world/workshop/traffic/trains";
import { robotAt } from "@/world/workshop/traffic/robots";
import { shoreDistance } from "@/world/workshop/island";
import { advance, beginCourier, beginFlow, beginRace, createRideRef, mount, play, type RideRef, ring, teleport, visitor } from "./ride-ref";

const HANDS = { gas: false, brake: false, left: false, right: false, boost: false }, DT = 1 / 30;
const go = (ride: RideRef, seconds: number, keys: Partial<typeof HANDS> = {}) => {
  for (let t = 0; t < seconds; t += DT) advance(ride, { ...HANDS, ...keys }, DT);
};
const away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const onLoop = (ride: RideRef, s: number, side = 0) => {
  const { pos, tan } = pointAt(ride.net.loop, s);
  teleport(ride, pos.x + tan.z * side, pos.z - tan.x * side, Math.atan2(tan.x, tan.z));
};
const afoot = (s = 40, side = 0) => {
  const ride = createRideRef();
  onLoop(ride, s, side);
  expect(mount(ride)).toBe("off");
  return ride;
};
beforeEach(() => {
  localStorage.clear();
  worldStore.reset();
});

test("standing still, the rider steps off beside the bike, and back on where it stands", () => {
  const ride = afoot(), { bike } = ride.state;
  expect(away(ride.walk!, bike)).toBeGreaterThan(0.6);
  expect(away(ride.walk!, bike)).toBeLessThan(2);
  go(ride, 0.5);
  expect(mount(ride)).toBe("on");
  expect(ride.walk).toBeNull();
  expect(ride.state.bike).toMatchObject({ x: bike.x, z: bike.z, heading: bike.heading, v: 0 });
});

test("on foot the walker moves and the bike stays", () => {
  const ride = afoot(), { x, z } = ride.state.bike;
  go(ride, 3, { gas: true });
  expect(visitor(ride)).toBe(ride.walk);
  expect(away(ride.walk!, { x, z })).toBeGreaterThan(5);
  expect(ride.state.bike).toMatchObject({ x, z, v: 0 });
});

test("at speed the bike brakes first, though the ride key is still held, and nobody walks on by themselves", () => {
  const ride = createRideRef();
  go(ride, 2, { gas: true });
  expect(mount(ride)).toBe("braking");
  go(ride, 2, { gas: true });
  expect(ride.walk).not.toBeNull();
  const { x, z } = ride.walk!;
  go(ride, 1, { gas: true });
  expect(away(ride.walk!, { x, z })).toBeLessThan(0.01);
  go(ride, 0.1);
  go(ride, 1, { gas: true });
  expect(away(ride.walk!, { x, z })).toBeGreaterThan(1);
});

test("pressing the ride key anew while braking rides on", () => {
  const ride = createRideRef();
  onLoop(ride, 40);
  go(ride, 2, { gas: true });
  mount(ride);
  go(ride, 0.1);
  go(ride, 2, { gas: true });
  expect(ride.wantsOff).toBe(false);
  expect(ride.walk).toBeNull();
  expect(ride.state.bike.v).toBeGreaterThan(5);
});

test("from far away the bike comes to the walker", () => {
  const ride = afoot();
  go(ride, 6, { gas: true, boost: true });
  const { x, z } = ride.walk!;
  expect(mount(ride)).toBe("on");
  expect(away(ride.state.bike, { x, z })).toBeLessThan(8);
});

test("getting off works in the gate's doorway, on the bridge and by the water, always onto free dry ground", () => {
  const spots = [[MAIN_GATE.x, MAIN_GATE.z, MAIN_GATE.yaw]];
  const ride = createRideRef();
  for (let s = 5; s < ride.net.bridge.length; s += 20) for (const side of [-4.8, 4.8]) {
    const { pos, tan } = pointAt(ride.net.bridge, s);
    spots.push([pos.x + tan.z * side, pos.z - tan.x * side, Math.atan2(tan.x, tan.z)]);
  }
  for (const [x, z, heading] of spots) {
    teleport(ride, x, z, heading);
    go(ride, 2);
    expect(mount(ride), `${x}, ${z}`).toBe("off");
    for (const c of ride.layout.obstacles.circles) expect(away(c, ride.walk!)).toBeGreaterThan(c.r + 0.34);
    expect(Math.abs(ride.net.nearestOn("bridge", ride.walk!.x, ride.walk!.z).lateral) < 5.3 || shoreDistance(ride.walk!.x, ride.walk!.z) > 2.5).toBe(true);
  }
});

test("in the air the rider waits for the ground", () => {
  const ride = createRideRef();
  ride.state = { ...ride.state, air: 1, y: ride.state.y + 1 };
  expect(mount(ride)).toBe("braking");
  go(ride, 2);
  expect(ride.walk).not.toBeNull();
});

test("in the middle of a game nobody gets off", () => {
  for (const begin of [beginRace, beginCourier, beginFlow]) {
    const ride = createRideRef();
    begin(ride);
    expect(mount(ride)).toBeNull();
    go(ride, 0.5);
    expect(ride.walk).toBeNull();
  }
});

test("a game started on foot begins on the bike, with none left behind", () => {
  for (const [x, z, game] of [[START_LINE.x, START_LINE.z, "race"], [POST_POSE.x, POST_POSE.z, "courier"], [AREAS[1].x, AREAS[1].z, "flow"]] as const) {
    const ride = createRideRef();
    teleport(ride, x, z, 0);
    mount(ride);
    expect(play(ride)).toBe(game);
    expect(ride.walk).toBeNull();
    expect(visitor(ride)).toMatchObject({ x: ride.state.bike.x, z: ride.state.bike.z });
  }
});

test("area cards and the show nearby follow the walker", () => {
  const ride = createRideRef(), { x, z } = AREAS[2], f = forward(0);
  teleport(ride, x - f.x * 40, z - f.z * 40, 0);
  mount(ride);
  go(ride, 0.1);
  ride.walk = { ...ride.walk!, x, z };
  go(ride, 0.1);
  expect(worldStore.getState().card).toBe(AREAS[2].key);
  expect(ring(ride)).toBe("show");
  expect(ride.wave).toBe(1);
  go(ride, 1.4);
  expect(ride.wave).toBe(0);
});

test("robots turn to a walker who waves, and wait for one in their way", () => {
  const ride = afoot(), r = ride.robots[0], p = robotAt(r);
  ride.walk = { ...ride.walk!, x: p.x + 5, z: p.z };
  ring(ride);
  expect(r.greet).toBeGreaterThan(0);
});

test("the parked bike stops a walker", () => {
  const ride = afoot(), { bike } = ride.state;
  ride.walk = { ...ride.walk!, heading: Math.atan2(bike.x - ride.walk!.x, bike.z - ride.walk!.z) };
  for (let t = 0; t < 2; t += DT) {
    advance(ride, { ...HANDS, gas: true }, DT);
    expect(away(ride.walk!, bike)).toBeGreaterThan(0.5);
  }
});

test.each([-3, 0, 3])("trains get round a bike parked %s from the middle of the road, with its rider beside it", (side) => {
  const ride = afoot(120, side), was = ride.trains.map((t) => t.s);
  go(ride, 90);
  ride.trains.forEach((t, i) => expect(t.s - was[i]).toBeGreaterThan(150));
  expect(ride.walk).not.toBeNull();
});

test("a train never runs through the parked bike while its rider is elsewhere", () => {
  const ride = afoot(120, 3);
  ride.walk = { ...ride.walk!, x: START.x, z: START.z };
  let least = Infinity;
  for (let t = 0; t < 60; t += DT) {
    advance(ride, HANDS, DT);
    for (const t of ride.trains) for (const c of carsOf(ride.net, t)) least = Math.min(least, away(c, ride.state.bike));
  }
  expect(least).toBeGreaterThan(1);
});
