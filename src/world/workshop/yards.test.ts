// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { createNet } from "./net";
import { PAVEMENT, pavementGap } from "./village";
import { createYards, LINE } from "./yards";

const net = createNet(), layout = createLayout(net, machineSolids(en)), yards = createYards(net, layout), circles = layout.solids.flatMap((s) => s.circles);
const open = (p: { x: number; z: number }, r: number) => circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r + r) && Math.abs(net.nearest(p.x, p.z).lateral) > 7 + r && pavementGap(layout.village.pavements, p.x, p.z) > PAVEMENT / 2 + r;

test("most stilt houses have washing out, clear of everything", () => {
  expect(yards.lines.length).toBeGreaterThanOrEqual(6);
  for (const l of yards.lines) for (const k of [-0.5, 0, 0.5]) expect(open({ x: l.x + Math.sin(l.turn) * LINE * k, z: l.z + Math.cos(l.turn) * LINE * k }, 0.2)).toBe(true);
});

test("a few hens scratch about on free ground near the houses", () => {
  expect(yards.hens.length).toBeGreaterThanOrEqual(12);
  expect(yards.hens.length).toBeLessThanOrEqual(33);
  for (const h of yards.hens) {
    expect(open(h, 0.25)).toBe(true);
    expect(Math.min(...layout.things.filter((t) => t.stilts).map((t) => Math.hypot(t.x - h.x, t.z - h.z)))).toBeLessThan(10);
  }
});

test("the yards are the same each time", () => {
  expect(createYards(net, layout)).toEqual(yards);
});
