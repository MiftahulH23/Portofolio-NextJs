import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Scene } from "three";
import { expect, test } from "vitest";
import { restShadows } from "./shade";

test("moving parts of a machine throw a shadow only while the visitor is near; what never did still doesn't", () => {
  const scene = new Scene(), at = (x: number, casts: boolean) => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 1), machine = new Group();
    mesh.setMatrixAt(0, new Matrix4());
    mesh.castShadow = casts;
    machine.position.x = x;
    scene.add(machine.add(mesh));
    return mesh;
  };
  const near = at(5, true), far = at(100, true), never = at(5, false), casts = () => [near, far, never].map((m) => m.castShadow);
  scene.updateMatrixWorld();
  restShadows(scene, { x: 0, z: 0 });
  expect(casts()).toEqual([true, false, false]);
  restShadows(scene, { x: 100, z: 0 });
  expect(casts()).toEqual([false, true, false]);
});
