// @vitest-environment node
import { readFile } from "node:fs/promises";
import { MeshoptDecoder } from "meshoptimizer";
import { type Group, Mesh, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, expect, test } from "vitest";
import { createCharacter } from "./body";
import { ridePose, standPose, walkPose } from "./poses";

const models: Record<string, Group> = {};
beforeAll(async () => {
  // The loader looks for these outside a browser.
  Object.assign(globalThis, { self: globalThis });
  for (const name of ["character", "character-light"]) {
    const b = await readFile(`public/models/${name}.glb`);
    models[name] = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "")).scene;
  }
});

function lowest(mesh: SkinnedMesh) {
  const v = new Vector3(), n = mesh.geometry.getAttribute("position").count;
  let low = Infinity;
  mesh.updateMatrixWorld(true);
  mesh.skeleton.update();
  for (let i = 0; i < n; i++) low = Math.min(low, mesh.getVertexPosition(i, v).y);
  return low;
}

test.each([["character", 8000], ["character-light", 3000]] as const)("%s keeps to its triangles and is drawn at once", (name, most) => {
  const c = createCharacter(models[name]), drawn: Mesh[] = [];
  c.group.traverse((o) => o instanceof Mesh && drawn.push(o));
  expect(drawn).toHaveLength(1);
  c.helmet(false);
  expect(c.triangles()).toBeLessThanOrEqual(most);
  c.helmet(true);
  expect(c.triangles()).toBeLessThanOrEqual(most);
  c.dispose();
});

test("the soles touch the ground, standing and walking", () => {
  const c = createCharacter(models.character), mesh = c.group.children.find((o) => o instanceof SkinnedMesh)!;
  c.pose(standPose(0));
  expect(Math.abs(lowest(mesh))).toBeLessThan(0.03);
  for (let i = 0; i < 12; i++) {
    c.pose(walkPose(i / 12, 2.2));
    expect(Math.abs(lowest(mesh)), `phase ${i}/12`).toBeLessThan(0.03);
  }
  c.pose(ridePose(0, 0, false));
  expect(lowest(mesh)).toBeGreaterThan(0.2);
  c.dispose();
});

test("a model without a part is refused", () => {
  const broken = models.character.clone(true);
  broken.getObjectByName("shin_l")!.removeFromParent();
  expect(() => createCharacter(broken)).toThrow(/shin_l/);
});
