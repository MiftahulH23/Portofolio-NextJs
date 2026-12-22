// @vitest-environment node
import { BoxGeometry, Color, Group, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from "three";
import { expect, test } from "vitest";
import { bake, fuse } from "./instances";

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
  // Drawn once before it is put in place, as on a slow connection: it must not be judged by its old spot later.
  meshes[1].computeBoundingSphere();
  put(2, new Matrix4().makeTranslation(7, 0, 0));
  if (!meshes[1].boundingSphere) meshes[1].computeBoundingSphere();
  expect(meshes[1].boundingSphere!.containsPoint(new Vector3(7, 0, 0))).toBe(true);
  const at = new Matrix4();
  meshes[1].getMatrixAt(2, at);
  expect(at.elements[12]).toBe(7);
});

test("fusing a model leaves at most two meshes on each part, and the parts still move on their own", () => {
  const model = new Group(), fork = new Group(), wheel = new Group();
  fork.name = "fork";
  wheel.name = "wheel";
  wheel.position.set(0, 0, 3);
  const box = (on: Group, name: string) => on.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name, color: 0x884422 })));
  for (const name of ["paint_red", "rubber", "brass"]) box(fork, name);
  for (const name of ["paint_red", "rubber"]) box(wheel, name);
  fork.add(wheel);
  model.add(fork);
  const own = (g: Object3D) => g.children.filter((c) => c instanceof Mesh);
  // React may do this twice with the same model, so the second time must find it untouched.
  for (let time = 0; time < 2; time++) {
    const made = fuse(model, ["fork", "wheel"]), fused = made.model.getObjectByName("fork")!, turning = made.model.getObjectByName("wheel")!;
    expect(own(fused)).toHaveLength(2);
    expect(own(turning)).toHaveLength(1);
    expect(turning.parent).toBe(fused);
    const tyre = own(turning)[0] as Mesh;
    tyre.geometry.computeBoundingBox();
    // Measured from the wheel's own middle, so it still turns around it.
    expect(tyre.geometry.boundingBox!.max.z).toBeCloseTo(0.5);
    expect(new Color().fromBufferAttribute(tyre.geometry.getAttribute("color"), 0).getHex()).toBe(0x884422);
    expect(made.all).toHaveLength(6);
  }
  expect(own(fork)).toHaveLength(3);
});
