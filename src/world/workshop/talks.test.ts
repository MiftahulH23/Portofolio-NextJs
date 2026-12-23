// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { atTower } from "@/components/workshop/ride-ref";
import { atPost } from "./courier/addresses";
import { addressesOf } from "./courier/addresses";
import { atLake } from "./lanterns";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { AREAS, createNet } from "./net";
import { atStart } from "./race/course";
import { FIELD, fieldEdge, inPlot } from "./fields";
import { TALKERS, talkerNear, TALKS_WITHIN, within } from "./talks";
import { createRobots } from "./traffic/robots";
import { createVillagers } from "./villagers";
import { spotBeside } from "./walk";

const net = createNet(), layout = createLayout(net, machineSolids(en)), all = createVillagers(net, layout), of = (who: string) => all.find((v) => v.look === who)!;
const away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test("all of them are there, keep their places, and stand off the road", () => {
  for (const who of TALKERS) {
    expect(of(who), who).toBeDefined();
    expect(of(who).does).not.toBe("walk");
    expect(Math.abs(net.nearest(of(who).x, of(who).z).lateral)).toBeGreaterThan(8);
    for (const c of layout.obstacles.circles) expect(away(c, of(who)), who).toBeGreaterThan(c.r + 0.3);
    for (const a of addressesOf(net, layout)) expect(away(a, of(who)), who).toBeGreaterThan(3);
  }
  const area = (key: string) => AREAS.find((a) => a.key === key)!;
  expect(away(of("student"), area("education"))).toBeLessThan(32);
  expect(away(of("banker"), area("experience"))).toBeLessThan(32);
  expect(away(of("cleaner"), of("tea"))).toBeLessThan(45);
  expect(fieldEdge(of("paddy").x, of("paddy").z)).toBeLessThan(0);
  expect(of("paddy").z).toBeGreaterThan(FIELD.z1 - 3);
  const building = (kind: string) => layout.village.buildings.find((b) => b.kind === kind)!;
  expect(away(of("harvester"), building("truck"))).toBeLessThan(7);
  expect(away(of("guard"), building("guardPost"))).toBeLessThan(5);
});

test("Enter means one thing wherever somebody can be talked to", () => {
  for (const who of TALKERS) for (let a = 0; a < 6.3; a += 0.4) {
    const at = [of(who).x + Math.sin(a) * within.leave, of(who).z + Math.cos(a) * within.leave] as const;
    for (const offers of [atStart, atPost, atTower, atLake]) expect(offers(...at), who).toBe(false);
  }
});

test("the way to the post tower is as the man at the guard post tells it: south, on the right", () => {
  const { tan, s } = net.nearestOn("loop", of("guard").x, of("guard").z), tower = layout.reserved[4], on = net.nearestOn("loop", tower.x, tower.z);
  expect(tan.z).toBeLessThan(-0.9);
  expect(on.s).toBeGreaterThan(s);
  expect(on.lateral).toBeLessThan(0);
});

test("the officer at the western junction shows the right way: over the bridge, then left", () => {
  const officer = of("police"), { samples } = net.bridge, west = samples[0], end = samples[samples.length - 1], projects = AREAS.find((a) => a.key === "projects")!;
  expect(away(officer, west.pos)).toBeLessThan(18);
  const over = { x: end.pos.x - west.pos.x, z: end.pos.z - west.pos.z }, on = { x: projects.x - end.pos.x, z: projects.z - end.pos.z };
  // Left of the way one is going.
  expect(over.z * on.x - over.x * on.z).toBeGreaterThan(0);
  const robot = createRobots(net, layout).flatMap((r) => r.path);
  expect(Math.min(...robot.map((p) => away(p, officer)))).toBeGreaterThan(0.9);
});

test("there is room to stand and talk to each of them", () => {
  for (const who of TALKERS) {
    const v = of(who), free = Array.from({ length: 16 }, (_, i) => ({ x: v.x + Math.sin(i * 0.39) * 2.4, z: v.z + Math.cos(i * 0.39) * 2.4 })).filter((p) => layout.obstacles.circles.every((c) => away(c, p) > c.r + 0.9) && !inPlot(p.x, p.z, 0.5));
    expect(free.length, who).toBeGreaterThan(2);
    expect(spotBeside(net, layout.obstacles, { ...free[0], heading: 0 } as never), who).not.toBeNull();
  }
});

test("the nearest one within reach is offered, not to someone rushing by, and without flicker", () => {
  const v = (look: string, x: number) => ({ look, x, z: 0 }) as (typeof all)[number], two = [v("tea", 0), v("imam", 4), v("elder", 2)];
  expect(talkerNear(two, { x: 0.5, z: 0 }, 0, null)).toBe("tea");
  expect(talkerNear(two, { x: 3.5, z: 0 }, 0, null)).toBe("imam");
  expect(talkerNear(two, { x: 0.5, z: 0 }, 5, null)).toBeNull();
  expect(talkerNear(two, { x: 0, z: TALKS_WITHIN + 0.2 }, 0, null)).toBeNull();
  // Between the two, whoever was offered stays.
  expect(talkerNear(two, { x: 2.1, z: 0 }, 0, "tea")).toBe("tea");
  expect(talkerNear(two, { x: 1.9, z: 0 }, 0, "imam")).toBe("imam");
  expect(talkerNear(two, { x: 0, z: TALKS_WITHIN + 0.2 }, 0, "tea")).toBe("tea");
});
