import { DoubleSide, MeshStandardMaterial } from "three";
import type { Building } from "@/world/workshop/village";
import { LINE } from "@/world/workshop/yards";
import { Batch } from "../Batch";
import { BRASS, CREAM, DARK_WOOD, GREEN, MUSTARD, RED, STONE, WOOD } from "../shapes";

const FLAT = Math.PI / 2, TILE = 0x9a4a32, FAR_TILE = 0x83402d, FAR_WALL = 0xd8c6a2;

/** Plain versions of the fixed buildings, for as long as the models are not there. */
export const PLAIN: Record<Building["kind"], (b: Batch) => void> = {
  mosque(b) {
    b.box(STONE, [9.6, 0.5, 11.4], [0, 0.15, 1]).box(CREAM, [9, 4, 9], [0, 2.3, 0]).box(GREEN, [10, 0.4, 10], [0, 4.4, 0]).box(GREEN, [6, 1.6, 6], [0, 5.2, 0]);
    b.ball(GREEN, 2, [0, 6.6, 0]).cone(BRASS, 0.2, 1.4, [0, 9.2, 0]);
    b.cylinder(CREAM, [0.6, 0.8, 11], [-4, 5.5, -4]).ball(GREEN, 0.8, [-4, 11.4, -4]);
  },
  stall(b) {
    for (const x of [-2.3, 2.3]) for (const z of [-1.6, 1.2]) b.box(DARK_WOOD, [0.16, 2.8, 0.16], [x, 1.4, z]);
    b.box(WOOD, [4.6, 1.2, 0.1], [0, 0.6, -1.6]).box(WOOD, [4.2, 1, 0.6], [0, 0.5, 0.6]).box(TILE, [5.4, 0.16, 4], [0, 3, 0], [0.16, 0, 0]);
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
