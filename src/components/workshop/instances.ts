import { type Group, InstancedMesh, type Material, Matrix4, Mesh, type Object3D } from "three";

export function nodeOf(model: Group, name: string): Object3D {
  const found = model.getObjectByName(name);
  if (!found) throw new Error(`model has no "${name}"`);
  return found;
}

/** Draws a node of a model many times at once. `put` moves one copy; the caller disposes the meshes. */
export function copies(model: Group, name: string, count: number, material?: Material) {
  const node = nodeOf(model, name);
  model.updateMatrixWorld(true);
  const back = node.matrixWorld.clone().invert(), m = new Matrix4();
  const parts: { mesh: InstancedMesh; own: Matrix4 }[] = [];
  node.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const mesh = new InstancedMesh(o.geometry, material ?? o.material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    parts.push({ mesh, own: new Matrix4().multiplyMatrices(back, o.matrixWorld) });
  });
  return {
    meshes: parts.map((p) => p.mesh),
    put(i: number, at: Matrix4) {
      for (const { mesh, own } of parts) {
        mesh.setMatrixAt(i, m.multiplyMatrices(at, own));
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
