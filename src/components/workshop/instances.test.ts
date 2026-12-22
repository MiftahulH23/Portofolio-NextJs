// @vitest-environment node
import { BoxGeometry, Color, Group, Matrix4, Mesh, MeshStandardMaterial } from "three";
import { expect, test } from "vitest";
import { bake } from "./instances";

test("baking a node keeps every part's place and colour, in one mesh for paint and one for metal", () => {
  const model = new Group(), node = new Group();
  node.name = "machine";
  node.position.set(5, 0, 0);
  const part = (name: string, color: number, x: number) => {
    const m = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name, color }));
    m.position.x = x;
    node.add(m);
  };
  part("paint_red", 0xff0000, 2);
  part("wood", 0x00ff00, -2);
  part("brass", 0x0000ff, 0);
  model.add(node);
  const { meshes, put } = bake(model, "machine", 3);
  expect(meshes).toHaveLength(2);
  meshes[0].geometry.computeBoundingBox();
  // Measured from the node itself, wherever it stands in the model.
  expect(meshes[0].geometry.boundingBox!.min.x).toBeCloseTo(-2.5);
  expect(meshes[0].geometry.boundingBox!.max.x).toBeCloseTo(2.5);
  const colors = meshes[0].geometry.getAttribute("color");
  expect(new Color().fromBufferAttribute(colors, 0).getHex()).toBe(0xff0000);
  expect(new Color().fromBufferAttribute(colors, colors.count - 1).getHex()).toBe(0x00ff00);
  put(2, new Matrix4().makeTranslation(7, 0, 0));
  const at = new Matrix4();
  meshes[1].getMatrixAt(2, at);
  expect(at.elements[12]).toBe(7);
});
