import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { BufferAttribute, BufferGeometry } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { mergeGeometries, mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * @typedef {{ name: string, parent?: string, pivot: number[] }} ModelNode
 * @typedef {{ file: string, node: string, material: string, offset?: number[], maxTriangles?: number, crease?: number }} ModelPart
 * @typedef {{ name: string, maxTriangles: number, maxBytes: number, nodes: ModelNode[], parts: ModelPart[] }} Manifest
 */

/** Degrees; edges sharper than this stay sharp. */
const CREASE = 35;
/** CAD millimetres, Z up, front -Y → world metres, Y up, front +Z. `+ 0` turns -0 into 0. */
export const toWorld = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000 + 0];

/** @param {ArrayBuffer} buffer @param {number[]} pivot @param {number[]} [offset] CAD millimetres */
function loadPart(buffer, pivot, [ox, oy, oz] = [0, 0, 0]) {
  const source = new STLLoader().parse(buffer).getAttribute("position");
  const out = new Float32Array(source.count * 3);
  for (let i = 0; i < source.count; i++) {
    const p = toWorld([source.getX(i) + ox, source.getY(i) + oy, source.getZ(i) + oz]);
    for (let a = 0; a < 3; a++) out[i * 3 + a] = p[a] - pivot[a];
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(out, 3));
  return mergeVertices(g, 1e-5);
}

function simplify(g, target) {
  const index = new Uint32Array(g.index.array);
  if (index.length / 3 <= target) return g;
  const [next] = MeshoptSimplifier.simplify(index, g.getAttribute("position").array, 3, target * 3, 1);
  g.setIndex(new BufferAttribute(next, 1));
  return g;
}

const triangleCount = (g) => g.index.count / 3;

/** The most triangles one part may have: simple parts keep all of theirs, and dense ones split what is left. */
function triangleCap(counts, budget) {
  const sorted = [...counts].sort((a, b) => a - b);
  let left = budget;
  for (let i = 0; i < sorted.length; i++) {
    const fair = Math.floor(left / (sorted.length - i));
    if (sorted[i] > fair) return fair;
    left -= sorted[i];
  }
  return Infinity;
}

/**
 * @param {Manifest} manifest
 * @param {(file: string) => Promise<ArrayBuffer>} readStl
 * @returns {Promise<{ glb: Uint8Array, triangles: number }>}
 */
export async function buildGlb(manifest, readStl) {
  const nodeSpecs = new Map(manifest.nodes.map((n) => [n.name, n]));
  for (const p of manifest.parts) if (!nodeSpecs.has(p.node)) throw new Error(`${p.file}: unknown node "${p.node}"`);
  for (const n of manifest.nodes) if (n.parent && !nodeSpecs.has(n.parent)) throw new Error(`${n.name}: unknown parent "${n.parent}"`);
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);

  const parts = await Promise.all(
    manifest.parts.map(async (p) => ({ ...p, geometry: loadPart(await readStl(p.file), nodeSpecs.get(p.node).pivot, p.offset) })),
  );
  const cap = triangleCap(parts.map((p) => Math.min(triangleCount(p.geometry), p.maxTriangles ?? Infinity)), manifest.maxTriangles);

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(manifest.name);
  const nodes = new Map(manifest.nodes.map((n) => [n.name, doc.createNode(n.name)]));
  for (const n of manifest.nodes) {
    const parent = n.parent ? nodeSpecs.get(n.parent).pivot : [0, 0, 0];
    nodes.get(n.name).setTranslation(n.pivot.map((v, a) => v - parent[a]));
    (n.parent ? nodes.get(n.parent) : scene).addChild(nodes.get(n.name));
  }

  const materials = new Map();
  let triangles = 0;
  for (const spec of manifest.nodes) {
    const own = parts.filter((p) => p.node === spec.name);
    if (!own.length) continue;
    const mesh = doc.createMesh(spec.name);
    for (const name of new Set(own.map((p) => p.material))) {
      const shapes = own
        .filter((p) => p.material === name)
        .map(({ geometry, maxTriangles = Infinity, crease = CREASE }) => {
          const small = simplify(geometry, Math.min(cap, maxTriangles));
          return toCreasedNormals(small, (crease * Math.PI) / 180);
        });
      const g = mergeVertices(mergeGeometries(shapes), 1e-5);
      triangles += triangleCount(g);
      if (!materials.has(name)) materials.set(name, doc.createMaterial(name));
      const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      mesh.addPrimitive(
        doc.createPrimitive()
          .setMaterial(materials.get(name))
          .setIndices(accessor("SCALAR", new Uint32Array(g.index.array)))
          .setAttribute("POSITION", accessor("VEC3", new Float32Array(g.getAttribute("position").array)))
          .setAttribute("NORMAL", accessor("VEC3", new Float32Array(g.getAttribute("normal").array))),
      );
    }
    // Quantisation rewrites the transform of the node that holds the mesh, so the named pivot stays separate.
    nodes.get(spec.name).addChild(doc.createNode().setMesh(mesh));
  }

  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }).writeBinary(doc);
  if (triangles > manifest.maxTriangles) throw new Error(`${manifest.name}: ${triangles} triangles exceeds ${manifest.maxTriangles}`);
  if (glb.byteLength > manifest.maxBytes) throw new Error(`${manifest.name}: ${glb.byteLength} bytes exceeds ${manifest.maxBytes} bytes`);
  return { glb, triangles };
}
