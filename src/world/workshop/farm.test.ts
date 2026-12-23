// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { addressesOf } from "./courier/addresses";
import { groundHeight, shoreDistance } from "./island";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { AREAS, createNet } from "./net";
import { from } from "./village";

const net = createNet(), layout = createLayout(net, machineSolids(en)), { things, village } = layout, away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const of = (kind: string) => village.buildings.find((b) => b.kind === kind)!, area = (key: string) => AREAS.find((a) => a.key === key)!;
const palms = things.filter((t) => t.kind === "oil");

test("oil palms stand in rows on the slope between areas 3 and 4, outside the road", () => {
  expect(palms.length).toBeGreaterThanOrEqual(32);
  expect(palms.length).toBeLessThanOrEqual(60);
  const s3 = net.nearestOn("loop", area("experience").x, area("experience").z).s, s4 = net.nearestOn("loop", area("projects").x, area("projects").z).s;
  for (const p of palms) {
    const { s, lateral } = net.nearestOn("loop", p.x, p.z);
    expect(s).toBeGreaterThan(s3);
    expect(s).toBeLessThan(s4);
    expect(lateral).toBeGreaterThan(10);
    expect(shoreDistance(p.x, p.z)).toBeGreaterThan(6);
    // Planted, not strewn about: each has a neighbour at the planting distance, and none nearer.
    const d = palms.filter((o) => o !== p).map((o) => away(o, p)).sort((a, b) => a - b);
    expect(d[0]).toBeGreaterThan(5.5);
    expect(d[0]).toBeLessThan(16);
  }
});

test("the truck has a level clearing among the palms, off the road", () => {
  const truck = of("truck");
  for (const p of palms) expect(away(p, truck)).toBeGreaterThan(7);
  expect(palms.filter((p) => away(p, truck) < 22).length).toBeGreaterThan(4);
  for (const c of truck.circles) expect(Math.abs(net.nearest(c.x, c.z).lateral) - c.r).toBeGreaterThan(8);
});

test("the guard post and the coffee stall face the eastern end of the bridge", () => {
  const end = net.bridge.samples[net.bridge.samples.length - 1].pos;
  for (const kind of ["guardPost", "coffee"]) {
    const b = of(kind);
    expect(away(b, end), kind).toBeLessThan(26);
    const front = from(b, 0, 1), d = away(b, end);
    expect(((front.x - b.x) * (end.x - b.x) + (front.z - b.z) * (end.z - b.z)) / d, kind).toBeGreaterThan(0.6);
    for (const c of b.circles) expect(Math.abs(groundHeight(net, c.x, c.z) - groundHeight(net, b.x, b.z)), kind).toBeLessThan(0.12);
  }
  expect(away(of("guardPost"), of("coffee"))).toBeGreaterThan(8);
});

test("every house still stands and can be delivered to", () => {
  expect(addressesOf(net, layout)).toHaveLength(21);
});
