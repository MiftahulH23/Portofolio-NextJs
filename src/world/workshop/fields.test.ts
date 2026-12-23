// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { BUNDS, FIELD, fieldEdge, fieldLevel, inPlot, PLOTS } from "./fields";
import { groundHeight, shoreDistance } from "./island";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { createNet } from "./net";
import { stepWalk, type Walker } from "./walk";

const net = createNet(), layout = createLayout(net, machineSolids(en));

test("fifteen plots in three rows, outside the road in the south, dry side of the beach", () => {
  expect(PLOTS).toHaveLength(15);
  for (const p of PLOTS) for (const x of [p.x0, p.x1]) for (const z of [p.z0, p.z1]) {
    expect(z).toBeLessThan(-130);
    expect(shoreDistance(x, z)).toBeGreaterThan(6);
    expect(Math.abs(net.nearest(x, z).lateral)).toBeGreaterThan(13);
  }
  expect(new Set(PLOTS.map((p) => p.crop)).size).toBe(3);
});

test("the land is level along each row, steps down toward the sea, and has no cliffs", () => {
  for (const p of PLOTS) for (const x of [p.x0, (p.x0 + p.x1) / 2, p.x1]) expect(groundHeight(net, x, p.z0 + 1)).toBeCloseTo(p.level, 5);
  expect(fieldLevel(FIELD.z1)).toBeGreaterThan(fieldLevel(FIELD.z0));
  for (let x = FIELD.x0 - 12; x < FIELD.x1 + 12; x += 0.5) for (let z = FIELD.z0 - 8; z < FIELD.z1 + 12; z += 0.5) {
    if (shoreDistance(x, z) < 1) continue;
    expect(Math.abs(groundHeight(net, x + 0.5, z) - groundHeight(net, x, z)), `${x} ${z}`).toBeLessThan(0.4);
    expect(Math.abs(groundHeight(net, x, z + 0.5) - groundHeight(net, x, z)), `${x} ${z}`).toBeLessThan(0.4);
  }
});

test("the road beside the fields keeps its height", () => {
  for (const { pos } of net.loop.samples) if (fieldEdge(pos.x, pos.z) < 20) expect(groundHeight(net, pos.x, pos.z)).toBeCloseTo(pos.y, 1);
});

test("nothing else stands in the fields, and nothing tall between them and the road", () => {
  for (const { owner, circles } of layout.solids) for (const c of circles) expect(fieldEdge(c.x, c.z), owner).toBeGreaterThan(c.r);
  for (const t of layout.things) if (["round", "pine", "house", "oil"].includes(t.kind)) expect(t.x > FIELD.x0 + 4 && t.x < FIELD.x1 - 4 && t.z > FIELD.z1 && t.z < -122, `${t.kind} ${t.x} ${t.z}`).toBe(false);
});

test("a walker crosses the fields along the bunds and never steps into a plot", () => {
  const gas = { gas: true, brake: false, left: false, right: false, boost: false };
  const walk = (from: { x: number; z: number }, heading: number, seconds: number) => {
    let w: Walker = { ...from, y: 0, heading, v: 0, phase: 0 };
    for (let t = 0; t < seconds; t += 1 / 30) {
      w = stepWalk(net, layout.obstacles, w, gas, 1 / 30);
      expect(inPlot(w.x, w.z)).toBe(false);
    }
    return w;
  };
  for (const b of BUNDS.filter((b) => b.along === "z")) expect(walk({ x: (b.x0 + b.x1) / 2, z: FIELD.z1 }, Math.PI, 14).z).toBeLessThan(FIELD.z0 + 4);
  // Straight at a plot it is held at the edge.
  const p = PLOTS[0], w = walk({ x: (p.x0 + p.x1) / 2, z: FIELD.z1 }, Math.PI, 5);
  expect(w.z).toBeGreaterThan(p.z1);
});

test("every bund is wide enough for a bike", () => {
  for (const b of BUNDS) expect(b.along === "z" ? b.x1 - b.x0 : b.z1 - b.z0).toBeGreaterThanOrEqual(1.5);
});
