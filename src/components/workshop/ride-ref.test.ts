import { expect, test } from "vitest";
import { AREAS } from "@/world/workshop/net";
import { carsOf } from "@/world/workshop/traffic/trains";
import { robotAt } from "@/world/workshop/traffic/robots";
import { advance, beginCourier, beginRace, createRideRef, endCourier, endRace, ring, teleport } from "./ride-ref";

test("the bell wakes the machine nearby, and only that one", () => {
  const ride = createRideRef();
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  ring(ride);
  expect(ride.show).toMatchObject({ skills: 0, experience: 1, projects: 0, education: 0, contact: 0 });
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
