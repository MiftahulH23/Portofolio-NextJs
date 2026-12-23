import { BufferGeometry, Color, Float32BufferAttribute, type Group, InstancedMesh, type Material, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { weather } from "./dusk/look";

export function nodeOf(model: Group, name: string): Object3D {
  const found = model.getObjectByName(name);
  if (!found) throw new Error(`model has no "${name}"`);
  return found;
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

/** The paintwork and the metal of these meshes, each as one geometry with its material, measured from `node`. */
function merged(node: Object3D, meshes: readonly Mesh[]) {
  const kinds: [BufferGeometry[], BufferGeometry[]] = [[], []], back = node.matrixWorld.clone().invert();
  for (const o of meshes) kinds[METAL.has((o.material as Material).name) ? 1 : 0].push(painted(o, new Matrix4().multiplyMatrices(back, o.matrixWorld)));
  return kinds.flatMap((parts, metal) => {
    if (!parts.length) return [];
    const geometry = mergeGeometries(parts), material = weather(new MeshStandardMaterial({ vertexColors: true, metalness: metal ? 0.75 : 0.08, roughness: metal ? 0.35 : 0.65 }), 0.8);
    parts.forEach((p) => p.dispose());
    return [{ geometry, material }];
  });
}

/** One or two meshes that draw a whole node: its paintwork and its metal. The caller disposes geometry and material. */
export function bake(model: Group, name: string, count = 1) {
  const node = nodeOf(model, name), found: Mesh[] = [];
  model.updateMatrixWorld(true);
  node.traverse((o) => o instanceof Mesh && found.push(o));
  const all: { dispose(): void }[] = [], meshes = merged(node, found).map(({ geometry, material }) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    all.push(geometry, material, mesh);
    return mesh;
  });
  return {
    meshes, all,
    put(i: number, at: Matrix4) {
      for (const mesh of meshes) {
        mesh.setMatrixAt(i, at);
        mesh.instanceMatrix.needsUpdate = true;
        // Measured again when next drawn, or it would be left out of view by where it used to be.
        mesh.boundingSphere = null;
      }
    },
  };
}

/** A whole node as one geometry, paint and metal together. The caller disposes it. */
export function onePiece(model: Group, name: string) {
  const baked = bake(model, name), geometry = mergeGeometries(baked.meshes.map((m) => m.geometry));
  baked.all.forEach((d) => d.dispose());
  return geometry;
}

/** A copy of the model with one or two meshes in place of the many of each named part, which stay free to move. The caller disposes `all`. */
export function fuse(source: Group, names: readonly string[]): { model: Group; all: { dispose(): void }[] } {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  // A name the model lacks is left for its rig to complain about, if it needs the part.
  const parts = names.flatMap((name) => model.getObjectByName(name) ?? []).map((node) => ({ node, own: [] as Mesh[] }));
  model.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    let on: Object3D | null = o;
    while (on && !names.includes(on.name)) on = on.parent;
    parts.find((p) => p.node === on)?.own.push(o);
  });
  const all = parts.flatMap(({ node, own }) => {
    const made = merged(node, own);
    own.forEach((m) => m.removeFromParent());
    for (const { geometry, material } of made) {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      node.add(mesh);
    }
    return made.flatMap(({ geometry, material }) => [geometry, material]);
  });
  return { model, all };
}
