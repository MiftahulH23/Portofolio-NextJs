// @vitest-environment node
import { readdir, readFile, stat } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import { expect, test } from "vitest";

const MATERIALS = ["paint_red", "paint_cream", "paint_green", "paint_mustard", "paint_blue", "clear", "tea", "brass", "patina", "glass", "lamp", "steel", "wood", "wood_dark", "tile", "rubber", "skin", "hair", "brow", "lip", "eye_white", "eye_dark", "shirt", "denim", "sneaker", "sole", "leather", "helmet", "strap"];
type V3 = [number, number, number];
interface Contract { name: string; nodes: Record<string, V3>; min: V3; max: V3 }

/** `nodes` holds world pivots; `min` and `max` bound the overall size. */
const MODELS: Contract[] = [
  {
    name: "bike",
    nodes: { frame: [0, 0, 0], fork: [0, 0, 0.5], wheel_front: [0, 0.46, 0.62], wheel_rear: [0, 0.46, -0.62], crank: [0, 0.48, 0] },
    min: [0.5, 1.2, 1.9],
    max: [0.8, 1.6, 2.3],
  },
  {
    name: "main-gate",
    nodes: { frame: [0, 0, 0], door_left: [-6.5, 0, 0], door_right: [6.5, 0, 0], gear_1: [-3.36, 7.2, -0.56], gear_2: [-0.96, 7.2, -0.56], gear_3: [0.96, 7.2, -0.56], gear_4: [3.36, 7.2, -0.56] },
    min: [14, 8, 1],
    max: [19, 12, 3],
  },
  {
    name: "lantern-tower",
    nodes: { foot: [0, 0, 0], storey: [0, 0, 0], bracket: [0, 0, 0], ring: [0, 0, 0], plate: [0, 0, 0], head: [0, 0, 0], lamp: [0, 0, 0] },
    min: [8, 5.5, 8],
    max: [8.6, 7, 8.6],
  },
  {
    name: "assembly",
    nodes: { station: [0, 0, 0], station_arm: [0, 0, 0], belt: [0, 0, 0], roller: [0, 0, 0] },
    min: [5.3, 8, 4.4],
    max: [5.7, 8.5, 4.8],
  },
  {
    name: "project-machines",
    nodes: { booth: [0, 0, 0], awards: [0, 0, 0], awards_press: [0, 0, 0], awards_table: [0, 0, 0], sorter: [0, 0, 0], sorter_drum: [0, 0, 0], shelves: [0, 0, 0], shelves_mast: [0, 0, 0], shelves_lift: [0, 0, 0], tea: [0, 0, 0], tea_kettle: [0, 0, 0], tea_glass: [0, 0, 0], tea_liquid: [0, 0, 0] },
    min: [4.6, 7.5, 4.6],
    max: [5, 8.6, 5],
  },
  {
    name: "drafting-table",
    nodes: { stand: [0, 0, 0], board: [0, 0, 0], rail: [0, 0, 0], pen: [0, 0, 0] },
    min: [10, 8, 4.6],
    max: [10.4, 8.4, 5],
  },
  {
    name: "post-tower",
    nodes: { tower: [0, 0, 0], flag: [0, 0, 0], hatch: [0, 0, 0] },
    min: [6.9, 13.4, 6.9],
    max: [7.1, 13.9, 7.1],
  },
  {
    name: "street-lamp",
    nodes: { lamp: [0, 0, 0] },
    min: [0.6, 5.6, 2.2],
    max: [1.1, 5.9, 2.5],
  },
  {
    name: "water-mill",
    nodes: { mill: [0, 0, 0], wheel: [0, 0, 0] },
    min: [5.4, 9.6, 5],
    max: [5.8, 10, 5.6],
  },
  {
    name: "cargo-train",
    nodes: { engine: [0, 0, 0], wagon: [0, 0, 0], wheel: [0, 0, 0] },
    min: [1.2, 1.6, 2.4],
    max: [1.5, 2.4, 3.2],
  },
  {
    name: "courier-robot",
    nodes: { body: [0, 0, 0], lantern: [0, 0.6, -0.22] },
    min: [0.55, 1, 0.75],
    max: [0.75, 1.3, 1],
  },
  {
    name: "mosque",
    nodes: { mosque: [0, 0, 0], windows: [0, 0, 0] },
    min: [11.5, 12.7, 12.4],
    max: [12.2, 13.1, 13],
  },
  {
    name: "food-stall",
    nodes: { stall: [0, 0, 0], lamp: [0, 2.49, 1] },
    min: [5.2, 3.7, 4],
    max: [5.4, 3.9, 4.2],
  },
  {
    name: "tea-cart",
    nodes: { cart: [0, 0, 0] },
    min: [1.6, 2.2, 0.8],
    max: [1.8, 2.4, 0.9],
  },
  {
    name: "stilt-house",
    nodes: { house: [0, 0, 0], walls: [0, 0, 0], window: [1.62, 2.6, 1.42] },
    min: [6.3, 7, 6.9],
    max: [6.6, 7.3, 7.2],
  },
  {
    name: "guard-post",
    nodes: { post: [0, 0, 0], lamp: [0, 2.7, 0.55] },
    min: [3.6, 3.9, 3.6],
    max: [3.8, 4.3, 3.8],
  },
  {
    name: "palm-truck",
    nodes: { truck: [0, 0, 0] },
    min: [2.1, 2.1, 4.6],
    max: [2.3, 2.3, 4.8],
  },
  {
    name: "scooter",
    nodes: { body: [0, 0, 0], paint: [0, 0, 0], wheel: [0, 0, 0] },
    min: [0.7, 1.5, 2],
    max: [0.8, 1.7, 2.15],
  },
  ...(["hatchback", "suv-sport", "suv-family"] as const).map((name): Contract => ({
    name,
    nodes: { body: [0, 0, 0], paint: [0, 0, 0], glass: [0, 0, 0], wheel: [0, 0, 0] },
    min: [1.75, 1.7, 4.4],
    max: [2.2, 2.4, 4.9],
  })),
  {
    name: "oil-palm",
    nodes: { trunk: [0, 0, 0], frond: [0, 0, 0], bunch: [0, 0, 0], bunch_fine: [0, 0, 0] },
    min: [1.7, 4, 4.4],
    max: [2, 4.5, 5],
  },
  ...["character", "character-light"].map((name): Contract => ({
    name,
    nodes: { torso: [0, 1.12, 0], head: [0, 1.68, -0.02], hair: [0, 1.68, -0.02], helmet: [0, 1.68, -0.02], upperarm_l: [0.21, 1.667, 0], forearm_l: [0.21, 1.317, 0], hand_l: [0.21, 0.967, 0], thigh_l: [0.13, 1.12, 0], shin_l: [0.13, 0.56, 0], foot_l: [0.13, 0, 0], upperarm_r: [-0.21, 1.667, 0], forearm_r: [-0.21, 1.317, 0], hand_r: [-0.21, 0.967, 0], thigh_r: [-0.13, 1.12, 0], shin_r: [-0.13, 0.56, 0], foot_r: [-0.13, 0, 0] },
    min: [0.5, 1.95, 0.35],
    max: [0.65, 2.1, 0.5],
  })),
];

test.each(MODELS)("$name matches its contract", async ({ name, nodes, min, max }) => {
  const bytes = new Uint8Array(await readFile(`public/models/${name}.glb`));
  expect(bytes.byteLength).toBeLessThanOrEqual(400 * 1024);
  await MeshoptDecoder.ready;
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).readBinary(bytes);
  const root = doc.getRoot();
  for (const [node, pivot] of Object.entries(nodes)) {
    const found = root.listNodes().find((n) => n.getName() === node);
    expect(found, node).toBeDefined();
    found!.getWorldTranslation().forEach((v, i) => expect(Math.abs(v - pivot[i]), `${node} axis ${i}`).toBeLessThan(0.005));
  }
  let triangles = 0;
  for (const node of root.listNodes()) for (const p of node.getMesh()?.listPrimitives() ?? []) triangles += p.getIndices()!.getCount() / 3;
  expect(triangles).toBeLessThanOrEqual(25_000);
  const box = getBounds(root.listScenes()[0]);
  for (let a = 0; a < 3; a++) {
    expect(box.max[a] - box.min[a]).toBeGreaterThanOrEqual(min[a]);
    expect(box.max[a] - box.min[a]).toBeLessThanOrEqual(max[a]);
  }
  // The one wheel of the train, the scooter and the cars is measured from its middle. A tower's plate hangs below its own origin, and a plinth is sunk into the ground.
  expect(Math.abs(box.min[1])).toBeLessThan({ "lantern-tower": 1, assembly: 0.35, "project-machines": 1, "drafting-table": 0.35, "post-tower": 0.35, "street-lamp": 0.35, "water-mill": 2.7, "cargo-train": 0.29, scooter: 0.33, hatchback: 0.34, "suv-sport": 0.4, "suv-family": 0.4, "oil-palm": 0.8 }[name] ?? 0.02);
  for (const m of root.listMaterials()) expect(MATERIALS).toContain(m.getName());
});

test("all models together stay within 3 MB", async () => {
  const sizes = await Promise.all((await readdir("public/models")).map(async (f) => (await stat(`public/models/${f}`)).size));
  expect(sizes.reduce((a, b) => a + b)).toBeLessThanOrEqual(3 * 1024 * 1024);
});
