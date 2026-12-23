import { DoubleSide, MeshStandardMaterial } from "three";
import type { Building } from "@/world/workshop/village";
import { LINE } from "@/world/workshop/yards";
import { Batch } from "../Batch";
import { BLUE, BRASS, CREAM, DARK_WOOD, GREEN, MUSTARD, RED, STONE, WOOD } from "../shapes";

const FLAT = Math.PI / 2, TILE = 0x9a4a32, FAR_TILE = 0x83402d, FAR_WALL = 0xd8c6a2;

function stall(b: Batch) {
  for (const x of [-2.3, 2.3]) for (const z of [-1.6, 1.2]) b.box(DARK_WOOD, [0.16, 2.8, 0.16], [x, 1.4, z]);
  b.box(WOOD, [4.6, 1.2, 0.1], [0, 0.6, -1.6]).box(WOOD, [4.2, 1, 0.6], [0, 0.5, 0.6]).box(TILE, [5.4, 0.16, 4], [0, 3, 0], [0.16, 0, 0]);
}

/** A scooter and a car with the outline of the models, wheels and all, seen from far off or while the models are missing. */
export function plainScooter(b: Batch, color: number) {
  for (const z of [-0.72, 0.72]) b.cylinder(0x201c1a, [0.31, 0.31, 0.12], [0, 0.31, z], [0, 0, FLAT], 9);
  b.box(color, [0.3, 0.42, 0.95], [0, 0.6, -0.42]).box(0x2a2422, [0.28, 0.1, 0.78], [0, 0.84, -0.4]).box(color, [0.36, 0.08, 0.5], [0, 0.33, 0.24]).box(color, [0.36, 0.65, 0.12], [0, 0.68, 0.52], [-0.2, 0, 0]);
  b.box(0x3a3634, [0.68, 0.06, 0.06], [0, 1.1, 0.42]).box(0xfff1c9, [0.16, 0.1, 0.05], [0, 0.98, 0.56]);
}
export function plainCar(b: Batch, color: number, low: boolean) {
  const k = low ? 0.8 : 1;
  for (const x of [-0.82, 0.82]) for (const z of [-1.38, 1.38]) b.cylinder(0x201c1a, [0.36, 0.36, 0.22], [x, 0.36, z], [0, 0, FLAT], 10);
  b.box(color, [1.82, 0.72 * k, low ? 4.4 : 4.75], [0, 0.4 + 0.36 * k, 0]).box(0x1f2226, [1.56, 0.62 * k, low ? 2.3 : 3], [0, 0.4 + 1.03 * k, -0.6]).box(color, [1.5, 0.09, low ? 1.9 : 2.8], [0, 0.4 + 1.36 * k, -0.65]);
  for (const x of [-0.62, 0.62]) b.box(0xfff1c9, [0.34, 0.14, 0.05], [x, 0.4 + 0.5 * k, low ? 2.2 : 2.38]).box(0x8a1f1a, [0.24, 0.2, 0.05], [x, 0.4 + 0.52 * k, low ? -2.2 : -2.38]);
}

/** Plain versions of the fixed buildings, for as long as the models are not there. */
export const PLAIN: Record<Building["kind"], (b: Batch) => void> = {
  stall, coffee: stall,
  guardPost(b) {
    for (const x of [-1.4, 1.4]) for (const z of [-1.2, 1.2]) b.box(DARK_WOOD, [0.16, 2.9, 0.16], [x, 1.45, z]);
    b.box(WOOD, [3, 0.2, 2.6], [0, 0.35, 0]).box(WOOD, [3, 0.9, 0.1], [0, 0.9, -1.2]).box(TILE, [3.7, 0.2, 3.4], [0, 3, 0]).cone(TILE, 1.9, 1, [0, 3.6, 0], 4);
  },
  truck(b) {
    b.box(BLUE, [1.9, 1.5, 1.5], [0, 1.35, 1.5]).box(WOOD, [2, 0.7, 3], [0, 1.1, -0.8]).box(DARK_WOOD, [1.8, 0.3, 4.6], [0, 0.6, 0]);
    for (const x of [-0.85, 0.85]) for (const z of [-1.4, 1.5]) b.cylinder(DARK_WOOD, [0.42, 0.42, 0.25], [x, 0.42, z], [0, 0, FLAT]);
  },
  mosque(b) {
    b.box(STONE, [9.6, 0.5, 11.4], [0, 0.15, 1]).box(CREAM, [9, 4, 9], [0, 2.3, 0]).box(GREEN, [10, 0.4, 10], [0, 4.4, 0]).box(GREEN, [6, 1.6, 6], [0, 5.2, 0]);
    b.ball(GREEN, 2, [0, 6.6, 0]).cone(BRASS, 0.2, 1.4, [0, 9.2, 0]);
    b.cylinder(CREAM, [0.6, 0.8, 11], [-4, 5.5, -4]).ball(GREEN, 0.8, [-4, 11.4, -4]);
  },
  teaCart(b) {
    b.box(GREEN, [1.6, 0.7, 0.8], [0, 0.75, 0]).box(RED, [1.7, 0.1, 1], [0, 2.2, 0]);
    for (const x of [-0.7, 0.7]) b.box(WOOD, [0.06, 1.2, 0.06], [x, 1.6, 0]);
  },
};

/** A house on posts as it looks from far away. */
export function plainHouse(b: Batch) {
  for (const x of [-2.6, 0, 2.6]) for (const z of [-2.65, -0.15, 2.3]) b.box(DARK_WOOD, [0.22, 1.4, 0.22], [x, 0.65, z]);
  b.box(WOOD, [5.8, 0.2, 5.4], [0, 1.25, 0]).box(FAR_WALL, [5.2, 2.7, 3.7], [0, 2.7, -0.5]).box(DARK_WOOD, [1, 1.9, 0.1], [0, 2.3, 1.38]);
  b.extrude(FAR_TILE, [[-3, 0], [3, 0], [0, 2.7]], 6, [-3, 3.9, 0], [0, FLAT, 0]);
  b.box(WOOD, [1.2, 0.14, 2], [0, 0.65, 3.4], [0.62, 0, 0]);
}

/** Longer posts under every house, so that none hangs in the air where the land falls away. */
export function footings(b: Batch) {
  for (const x of [-2.6, -0.87, 0.87, 2.6]) for (const z of [-2.65, -0.15, 2.3]) b.box(STONE, [0.32, 1.3, 0.32], [x, -0.64, z]);
}

const CLOTHS = [[CREAM, 0.62, 0.8], [0x5b7f9a, 0.5, 0.95], [RED, 0.7, 0.6], [MUSTARD, 0.55, 0.75], [0x6d8f6a, 0.6, 0.9]] as const;

/** Two poles, a line and the washing on it, along Z. */
export function washing(b: Batch, k: number) {
  for (const s of [-0.5, 0.5]) b.box(DARK_WOOD, [0.09, 2.3, 0.09], [0, 1.05, s * LINE]).box(DARK_WOOD, [0.5, 0.06, 0.06], [0, 2.05, s * LINE]);
  b.box(0x4a4038, [0.015, 0.015, LINE], [0, 2.05, 0]);
  for (let i = 0; i < 4; i++) {
    const [color, wide, long] = CLOTHS[(i + k * 2) % CLOTHS.length];
    b.box(color, [0.025, long, wide], [0, 2.05 - long / 2, (i - 1.5) * 0.78], [0, 0, 0.05 * ((i % 2) * 2 - 1)]);
  }
}

/** A hen, beak toward +Z, turning about its feet. */
export function hen(b: Batch) {
  const body = 0xa8683a;
  b.ball(body, 0.17, [0, 0.27, 0], [0.8, 0.85, 1.15], 1).ball(body, 0.08, [0, 0.45, 0.15], [1, 1.25, 1], 1).box(0x4d3524, [0.04, 0.2, 0.16], [0, 0.4, -0.2], [0.5, 0, 0]);
  b.box(RED, [0.02, 0.06, 0.08], [0, 0.56, 0.15]).box(MUSTARD, [0.03, 0.03, 0.06], [0, 0.45, 0.25]);
  for (const x of [-0.05, 0.05]) b.box(MUSTARD, [0.02, 0.16, 0.02], [x, 0.07, 0]);
}

export const painted = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });

/** A shelter on posts to rest in from the work, open to the front (+Z), its roof of thatch. */
export function fieldHut(b: Batch) {
  const THATCH = 0x9a8250, BAMBOO = 0xb59a5e;
  for (const x of [-1.15, 1.15]) for (const z of [-0.9, 0.9]) b.cylinder(BAMBOO, [0.06, 0.07, 2.9], [x, 1.45, z], undefined, 6);
  b.box(DARK_WOOD, [2.6, 0.1, 2.1], [0, 1.02, 0]).box(BAMBOO, [2.4, 0.06, 0.06], [0, 1.5, -0.9]);
  for (const x of [-1.15, 1.15]) b.box(BAMBOO, [0.06, 0.06, 1.8], [x, 1.5, 0]);
  for (let i = 0; i < 7; i++) b.box(i % 2 ? WOOD : BAMBOO, [0.3, 0.44, 0.03], [-0.99 + i * 0.33, 1.29, -0.9]);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(THATCH, [3.2, 0.1, 0.78], [0, 3.42 - k * 0.36, s * (0.32 + k * 0.47)], [s * 0.66, 0, 0]);
  b.box(0x7d6840, [3.3, 0.16, 0.3], [0, 3.64, 0]);
  for (let i = 0; i < 3; i++) b.box(DARK_WOOD, [0.7, 0.05, 0.2], [0, 0.35 + i * 0.25, 1.62 - i * 0.2]);
}

/** An old shirt and a hat on two sticks, to keep the birds off. */
export function scarecrow(b: Batch, k: number) {
  const shirt = [0x7d3b35, 0x4f6474, 0x8a7440][k % 3];
  b.box(DARK_WOOD, [0.07, 2.5, 0.07], [0, 1.25, 0]).box(DARK_WOOD, [1.7, 0.06, 0.06], [0, 1.82, 0]);
  b.cylinder(shirt, [0.2, 0.32, 0.85], [0, 1.5, 0], undefined, 8);
  for (const s of [-1, 1]) b.cylinder(shirt, [0.1, 0.15, 0.55], [s * 0.44, 1.78, 0], [0, 0, s * 1.5], 7);
  b.ball(0xc2a878, 0.17, [0, 2.12, 0], [1, 1.15, 1], 1).cone(0xb89a58, 0.42, 0.24, [0, 2.36, 0], 10);
}

/** A white egret wading, or with its bill down in the water. */
export function egret(b: Batch, feeding: boolean) {
  const white = 0xf2ede2, head: [number, number, number] = feeding ? [0, 0.2, 0.52] : [0, 0.86, 0.24];
  b.ball(white, 0.17, [0, 0.46, 0], [0.75, 0.8, 1.5], 1);
  b.box(white, feeding ? [0.05, 0.05, 0.42] : [0.05, 0.42, 0.05], feeding ? [0, 0.36, 0.36] : [0, 0.68, 0.2], feeding ? [0.6, 0, 0] : [0.12, 0, 0]);
  b.ball(white, 0.065, head, [0.9, 0.9, 1.4], 1).box(0xc99a3a, [0.02, 0.02, 0.16], [0, head[1] - (feeding ? 0.07 : 0.01), head[2] + 0.13], [feeding ? 0.8 : 0.1, 0, 0]);
  for (const x of [-0.05, 0.05]) b.box(0x3a3330, [0.02, 0.38, 0.02], [x, 0.16, 0]);
}

/** A bunch of oil palm fruit: dark and orange, with a cut stalk. */
export function bunch(b: Batch, k: number) {
  const tone = [0x9c3d1c, 0x7a2c18, 0xb3581f][k % 3];
  b.ball(tone, 0.3, [0, 0, 0], [1, 1.15, 0.92], 1);
  for (let i = 0; i < 7; i++) b.ball(i % 3 ? 0x4c1c14 : 0xc9702a, 0.12, [Math.cos(i * 0.9) * 0.24, (i % 3) * 0.14 - 0.14, Math.sin(i * 0.9) * 0.22], [1, 1, 1], 0);
  b.box(0x8a7a4a, [0.09, 0.24, 0.09], [0, 0.4, 0]);
}
