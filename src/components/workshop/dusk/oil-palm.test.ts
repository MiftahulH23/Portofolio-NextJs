import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { expect, test } from "vitest";
import { FRONDS, palmSketch, palmTree, piece } from "./oil-palm";

/** The model's three parts as plain boxes, a frond lying along +Z. */
function model() {
  const all = new Group(), paint = (name: string) => new MeshBasicMaterial({ name });
  const part = (name: string, size: [number, number, number], at: [number, number, number], material: string) => {
    const mesh = new Mesh(new BoxGeometry(...size).translate(...at), paint(material)), node = new Group();
    node.name = name;
    all.add(node.add(mesh));
  };
  part("trunk", [1, 4.1, 1], [0, 1.55, 0], "wood_dark");
  part("frond", [1.8, 0.1, 4], [0, 0, 2], "paint_green");
  part("bunch", [0.6, 0.6, 0.6], [0, 0, 0], "paint_red");
  return all;
}

test("a tree has all its parts, spreads evenly and stays off the ground", () => {
  const g = palmTree(model()), box = new Box3().setFromBufferAttribute(g.getAttribute("position") as never), size = box.getSize(new Vector3());
  // Each box is 36 corners.
  expect(g.getAttribute("position").count).toBe((1 + FRONDS + 5) * 36);
  expect(size.x).toBeGreaterThan(7);
  expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(1);
  expect(box.max.y).toBeGreaterThan(6);
  expect(box.min.y).toBeCloseTo(-0.5);
});

test("the leaves are green, the oldest are dry, and light falls on them mostly from above", () => {
  const g = palmTree(model()), colour = g.getAttribute("color"), normal = g.getAttribute("normal"), at = (frond: number) => (1 + frond) * 36;
  expect(colour.getY(at(0))).toBeGreaterThan(colour.getX(at(0)));
  expect(colour.getX(at(FRONDS - 1))).toBeGreaterThan(colour.getY(at(FRONDS - 1)));
  for (let i = at(0); i < at(FRONDS); i++) expect(normal.getY(i)).toBeGreaterThan(-0.2);
});

test("from a distance the tree keeps its size with a fraction of the triangles", () => {
  const [middle, far] = [palmSketch(1), palmSketch(0.32)].map((g) => ({ count: g.getAttribute("position").count / 3, size: new Box3().setFromBufferAttribute(g.getAttribute("position") as never).getSize(new Vector3()) }));
  expect(middle.count).toBeLessThan(1500);
  expect(far.count).toBeLessThan(620);
  for (const { size } of [middle, far]) {
    expect(size.x).toBeGreaterThan(7);
    expect(size.x).toBeLessThan(9.5);
    expect(size.y).toBeGreaterThan(6);
  }
});

test("a part of the model comes with its own colours", () => {
  const colour = piece(model(), "bunch").getAttribute("color");
  expect(colour.getX(0)).toBeGreaterThan(colour.getY(0) * 3);
});
