// @vitest-environment node
import { Vector3 } from "three";
import { expect, test } from "vitest";
import { createVillagers } from "@/world/workshop/villagers";
import { createLayout } from "@/world/workshop/layout";
import { createNet } from "@/world/workshop/net";
import { LOOKS, partsOf, roomIn, SHAPES, shapeOf } from "./people";

const net = createNet(), villagers = createVillagers(net, createLayout(net));

test("everybody has clothes to wear, within the budget of triangles", () => {
  for (const v of villagers) for (const [fine, most] of [[true, 1500], [false, 600]] as const) {
    const n = partsOf(LOOKS[v.look], v.does === "sit").reduce((sum, p) => sum + shapeOf(p.shape, fine).index!.count / 3, 0);
    expect(n, `${v.look} ${fine}`).toBeLessThanOrEqual(most);
    expect(n).toBeGreaterThan(100);
  }
});

test("the shapes face outward", () => {
  const p = new Vector3(), n = new Vector3(), mid = new Vector3();
  for (const name of SHAPES) {
    const g = shapeOf(name, true), at = g.getAttribute("position"), way = g.getAttribute("normal");
    g.computeBoundingBox();
    g.boundingBox!.getCenter(mid);
    let out = 0;
    for (let i = 0; i < at.count; i++) if (n.fromBufferAttribute(way, i).dot(p.fromBufferAttribute(at, i).sub(mid)) > 0) out++;
    expect(out / at.count, name).toBeGreaterThan(0.7);
  }
});

test("no leg comes through a long skirt, nor a skirt through the tunic over it", () => {
  for (const [name, look] of Object.entries(LOOKS)) {
    const worn = partsOf(look), shapes = worn.map((p) => p.shape);
    if (shapes.includes("tunic")) expect(shapes, name).toContain("skirt");
    if (shapes.includes("skirt")) expect(worn.filter((p) => /thigh|shin/.test(p.part)), name).toEqual([]);
  }
  for (const spread of [0, 0.3, 0.6]) expect(roomIn("tunic", spread)).toBe(roomIn("skirt", spread));
  expect(roomIn("skirt", 0.5)).toBeGreaterThan(1.2);
  expect(roomIn("chest", 0.5)).toBe(1);
});
