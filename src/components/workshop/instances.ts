import { BufferGeometry, Color, Float32BufferAttribute, type Group, InstancedMesh, type Material, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

/** A part of a model with its paint written into the vertices, so that everything of one kind can share a draw call. */
function painted(mesh: Mesh, place: Matrix4): BufferGeometry {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, g = new BufferGeometry(), v = new Vector3();
  const tint = (mesh.material as MeshStandardMaterial).color, colors: number[] = [];
  // Written out in full: the file's own numbers are packed and can't be merged across parts.
  for (const name of ["position", "normal"]) {
    const from = source.getAttribute(name), out: number[] = [];
    for (let i = 0; i < from.count; i++) {
      v.fromBufferAttribute(from, i);
      if (name === "position") v.applyMatrix4(place);
      else v.transformDirection(place);
      out.push(v.x, v.y, v.z);
    }
    g.setAttribute(name, new Float32BufferAttribute(out, 3));
  }
  for (let i = 0; i < source.getAttribute("position").count; i++) colors.push(...new Color(tint).toArray());
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return g;
}

const METAL = new Set(["brass", "steel", "patina"]);

/** One or two meshes that draw a whole node: its paintwork and its metal. The caller disposes geometry and material. */
export function bake(model: Group, name: string, count = 1) {
  const node = nodeOf(model, name), kinds: [BufferGeometry[], BufferGeometry[]] = [[], []];
  model.updateMatrixWorld(true);
  const back = node.matrixWorld.clone().invert();
  node.traverse((o) => {
    if (o instanceof Mesh) kinds[METAL.has((o.material as Material).name) ? 1 : 0].push(painted(o, new Matrix4().multiplyMatrices(back, o.matrixWorld)));
  });
  const all: { dispose(): void }[] = [], meshes: InstancedMesh[] = [];
  kinds.forEach((parts, metal) => {
    if (!parts.length) return;
    const geometry = mergeGeometries(parts), material = new MeshStandardMaterial({ vertexColors: true, metalness: metal ? 0.4 : 0.08, roughness: metal ? 0.35 : 0.45 });
    parts.forEach((p) => p.dispose());
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    meshes.push(mesh);
    all.push(geometry, material, mesh);
  });
  return {
    meshes, all,
    put(i: number, at: Matrix4) {
      for (const mesh of meshes) {
        mesh.setMatrixAt(i, at);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
