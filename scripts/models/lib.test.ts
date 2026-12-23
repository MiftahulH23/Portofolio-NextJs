// @vitest-environment node
import { NodeIO, type Document, type Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { BoxGeometry, type BufferGeometry, Mesh, MeshBasicMaterial, SphereGeometry } from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { expect, test } from "vitest";
import { buildGlb, toWorld } from "./lib.mjs";

const stl = (g: BufferGeometry): ArrayBuffer => {
  const view = new STLExporter().parse(new Mesh(g, new MeshBasicMaterial()), { binary: true });
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
};

/** A 100 mm cube whose centre sits at the wheel: CAD (0, -620, 460) is world (0, 0.46, 0.62). */
const files: Record<string, BufferGeometry> = {
  "wheel.stl": new BoxGeometry(100, 100, 100).translate(0, -620, 460),
  "ball.stl": new SphereGeometry(100, 142, 72),
};
const read = async (file: string) => stl(files[file]);

const manifest = {
  name: "sample",
  maxTriangles: 5000,
  maxBytes: 400_000,
  nodes: [
    { name: "fork", pivot: [0, 0, 0.5] },
    { name: "wheel_front", parent: "fork", pivot: [0, 0.46, 0.62] },
  ],
  parts: [{ file: "wheel.stl", node: "wheel_front", material: "brass" }],
};

async function parse(glb: Uint8Array): Promise<Document> {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).readBinary(glb);
}
const find = (doc: Document, name: string): Node => doc.getRoot().listNodes().find((n) => n.getName() === name)!;

/** World bounds from decoded vertices, through quantisation transforms and pivots. */
function bounds(doc: Document) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const node of doc.getRoot().listNodes()) {
    const m = node.getWorldMatrix();
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const pos = prim.getAttribute("POSITION")!;
      const v = [0, 0, 0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        for (let a = 0; a < 3; a++) {
          const w = m[a] * v[0] + m[4 + a] * v[1] + m[8 + a] * v[2] + m[12 + a];
          min[a] = Math.min(min[a], w);
          max[a] = Math.max(max[a], w);
        }
      }
    }
  }
  return { min, max };
}

test("toWorld maps CAD front (-Y) to world front (+Z), and up to up", () => {
  expect(toWorld([0, -1000, 0])[2]).toBe(1);
  expect(toWorld([0, 0, 1000])[1]).toBe(1);
  expect(toWorld([1000, 0, 0])[0]).toBe(1);
});

test("keeps node names, hierarchy and pivots", async () => {
  const doc = await parse((await buildGlb(manifest, read)).glb);
  const wheel = find(doc, "wheel_front");
  expect(wheel.getParentNode()!.getName()).toBe("fork");
  wheel.getTranslation().forEach((v, i) => expect(v).toBeCloseTo([0, 0.46, 0.12][i], 5));
});

test("a part keeps its assembled place after the pivot is removed", async () => {
  const { min, max } = bounds(await parse((await buildGlb(manifest, read)).glb));
  [-0.05, 0.41, 0.57].forEach((v, i) => expect(Math.abs(min[i] - v)).toBeLessThan(0.001));
  [0.05, 0.51, 0.67].forEach((v, i) => expect(Math.abs(max[i] - v)).toBeLessThan(0.001));
});

test("materials carry the manifest name", async () => {
  const doc = await parse((await buildGlb(manifest, read)).glb);
  expect(doc.getRoot().listMaterials().map((m) => m.getName())).toEqual(["brass"]);
});

test("simplifies below maxTriangles", async () => {
  const dense = { ...manifest, maxTriangles: 2000, parts: [{ file: "ball.stl", node: "fork", material: "steel" }] };
  const { triangles } = await buildGlb(dense, read);
  expect(triangles).toBeLessThanOrEqual(2000);
  expect(triangles).toBeGreaterThan(500);
});

test("rejects a part whose node is not declared", async () => {
  const bad = { ...manifest, parts: [{ file: "wheel.stl", node: "ghost", material: "brass" }] };
  await expect(buildGlb(bad, read)).rejects.toThrow(/unknown node "ghost"/);
});

test("rejects output above maxBytes", async () => {
  await expect(buildGlb({ ...manifest, maxBytes: 10 }, read)).rejects.toThrow(/exceeds 10 bytes/);
});

test("an offset places a part drawn at its own origin", async () => {
  const centred = { ...manifest, parts: [{ file: "ball.stl", node: "wheel_front", material: "brass", offset: [0, -620, 460] }] };
  const { min, max } = bounds(await parse((await buildGlb(centred, read)).glb));
  expect((min[1] + max[1]) / 2).toBeCloseTo(0.46, 2);
  expect((min[2] + max[2]) / 2).toBeCloseTo(0.62, 2);
});

test("a dense part does not eat into the detail of a simple one", async () => {
  files["disc.stl"] = new SphereGeometry(100, 12, 10);
  const simple = { file: "disc.stl", node: "fork", material: "steel" };
  const alone = await buildGlb({ ...manifest, parts: [simple] }, read);
  const count = async (glb: Uint8Array) =>
    find(await parse(glb), "fork").listChildren().flatMap((n) => n.getMesh()?.listPrimitives() ?? []).find((p) => p.getMaterial()!.getName() === "steel")!.getIndices()!.getCount() / 3;
  const both = await buildGlb({ ...manifest, maxTriangles: 2000, parts: [simple, { file: "ball.stl", node: "fork", material: "brass" }] }, read);
  expect(await count(both.glb)).toBe(alone.triangles);
  expect(both.triangles).toBeLessThanOrEqual(2000);
});

test("a part that is drawn many times can have its own, lower limit", async () => {
  const sizes = async (part: object) => (await buildGlb({ ...manifest, parts: [...manifest.parts, { file: "ball.stl", node: "fork", material: "wood", ...part }] }, read)).triangles;
  expect(await sizes({})).toBeGreaterThan(3000);
  expect(await sizes({ maxTriangles: 200 })).toBeLessThanOrEqual(212);
});

test("a part with a wide crease angle is smooth where others keep their edges", async () => {
  const points = async (crease?: number) => {
    const doc = await parse((await buildGlb({ ...manifest, parts: [{ ...manifest.parts[0], crease }] }, read)).glb);
    return doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute("NORMAL")!.getCount();
  };
  expect(await points()).toBe(24);
  expect(await points(100)).toBeLessThan(24);
});
