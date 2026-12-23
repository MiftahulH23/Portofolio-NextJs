import type { ThingKind } from "@/world/workshop/layout";
import { SphereGeometry } from "three";
import type { Batch } from "./Batch";
import { PALETTE } from "./materials";

export const RED = PALETTE.paint_red.color, CREAM = PALETTE.paint_cream.color, GREEN = PALETTE.paint_green.color, MUSTARD = PALETTE.paint_mustard.color;
export const BRASS = 0xc9973a, STEEL = 0x9aa3a8, WOOD = PALETTE.wood.color, DARK_WOOD = 0x8f6238, BRICK = 0xa65a3f, GLASS = 0x8fc3d1, BLUE = 0x2f6690, STONE = 0xb0a48f;
const FLAT = Math.PI / 2;

/** Draws one kind around the batch's current spot, front toward +Z. `fine` is off on slower devices. */
type Draw = (b: Batch, tint: number, fine: boolean) => void;

function gearOutline(teeth: number, radius: number): [number, number][] {
  return Array.from({ length: teeth * 4 }, (_, i) => {
    const a = ((i + 0.5) / (teeth * 4)) * Math.PI * 2, r = i % 4 < 2 ? radius : radius * 0.82;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

function waterTower(b: Batch) {
  for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) b.box(GREEN, [0.32, 8.4, 0.32], [x, 4.2, z]).box(STONE, [0.9, 1.6, 0.9], [x, -0.5, z]);
  for (const y of [2.6, 5.4]) for (const s of [-2.1, 2.1]) b.box(GREEN, [4.4, 0.2, 0.2], [0, y, s]).box(GREEN, [0.2, 0.2, 4.4], [s, y, 0]);
  for (const s of [-2.1, 2.1]) for (const d of [-1, 1]) b.box(STEEL, [5, 0.09, 0.09], [0, 4, s], [0, 0, d * 0.59]);
  b.cylinder(DARK_WOOD, [3.3, 3.3, 0.35], [0, 8.5, 0], undefined, 24).cylinder(WOOD, [2.7, 2.85, 4.4], [0, 10.8, 0], undefined, 24);
  for (const y of [9.3, 10.7, 12.1]) b.cylinder(STEEL, [2.9, 2.9, 0.16], [0, y, 0], undefined, 24);
  b.cone(RED, 3.3, 2, [0, 14, 0], 24).ball(BRASS, 0.32, [0, 15.1, 0]);
  b.cylinder(BRASS, [0.18, 0.18, 8.4], [0, 4.2, 0]);
}


const WALLS = [CREAM, 0xd98a5b, 0x7fa9a3, 0xe6c06a, 0xc9d0c0], ROOFS = [RED, GREEN, BLUE, 0x8a4a35, 0x3f6f63];

/** A small home or workshop, 7.4 wide and 5.6 deep, with a gabled roof along its width. */
function house(b: Batch, tint: number, fine: boolean) {
  const wall = WALLS[tint % 5], roof = ROOFS[(tint >> 2) % 5], trim = wall === CREAM ? GREEN : CREAM, W = 7.4, D = 5.6, H = tint % 3 ? 3.3 : 4.6, TOP = H + 2.3;
  b.box(STONE, [W + 0.4, 3.4, D + 0.4], [0, -1.3, 0]).box(wall, [W, H, D], [0, 0.4 + H / 2, 0]);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) b.box(trim, [0.26, H, 0.26], [x, 0.4 + H / 2, z]);
  const eave = H + 0.4;
  b.extrude(wall, [[-D / 2, 0], [D / 2, 0], [0, TOP - eave + 0.25]], W, [-W / 2, eave, 0], [0, FLAT, 0]);
  const reach = D / 2 + 0.55, slope = Math.atan2(TOP - eave + 0.3, D / 2), plank = reach / Math.cos(slope);
  for (const s of [-1, 1]) {
    b.box(roof, [W + 1, 0.2, plank], [0, TOP + 0.45 - (reach / 2) * Math.tan(slope), (s * reach) / 2], [s * slope, 0, 0]);
    if (fine) for (let k = 1; k < 5; k++) b.box(roof, [W + 1.04, 0.07, 0.12], [0, TOP + 0.58 - ((reach * k) / 5) * Math.tan(slope), (s * reach * k) / 5], [s * slope, 0, 0]);
  }
  b.box(trim, [W + 1.1, 0.2, 0.34], [0, TOP + 0.5, 0]);
  b.box(BRICK, [0.8, 2.4, 0.8], [W / 2 - 1.5, TOP + 0.2, -1]).box(CREAM, [1, 0.2, 1], [W / 2 - 1.5, TOP + 1.45, -1]);
  const z = D / 2, shop = tint % 4 < 2, door = shop ? 1.4 : -1.6;
  b.box(trim, [1.7, 2.6, 0.16], [door, 1.7, z + 0.03]).box(roof, [1.35, 2.3, 0.22], [door, 1.55, z + 0.04]).ball(BRASS, 0.09, [door + 0.48, 1.5, z + 0.2], [1, 1, 1], 1).box(STONE, [2, 0.3, 0.9], [door, 0.25, z + 0.5]);
  const window = (x: number, y: number, w: number, face: number, at: number) => {
    const p = (dx: number, dy: number, out: number): [number, number, number] => (face ? [face * (at + out), y + dy, x + dx] : [x + dx, y + dy, at + out]);
    const s = (sx: number, sy: number, sz: number): [number, number, number] => (face ? [sz, sy, sx] : [sx, sy, sz]);
    b.box(trim, s(w + 0.3, 1.6, 0.14), p(0, 0, 0.03)).box(GLASS, s(w, 1.3, 0.2), p(0, 0, 0.03));
    if (!fine) return;
    b.box(trim, s(0.08, 1.3, 0.24), p(0, 0, 0.03)).box(trim, s(w, 0.08, 0.24), p(0, 0, 0.03));
    b.box(DARK_WOOD, s(w + 0.3, 0.34, 0.4), p(0, -0.98, 0.24));
    for (let k = -1; k <= 1; k++) b.ball([0xd9503f, 0xf0c04a, 0xf3e8dc][(k + 1 + tint) % 3], 0.17, p((k * w) / 3, -0.74, 0.26), [1, 1, 1], 0);
  };
  if (shop) {
    window(-1.5, 2, 2.6, 0, z);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? CREAM : roof, [0.56, 0.08, 1.3], [-2.9 + i * 0.56, 3.05, z + 0.6], [0.4, 0, 0]);
    b.extrude(MUSTARD, gearOutline(10, 0.62), 0.16, [door, 3.55, z + 0.08]);
  } else {
    window(1.4, 2, 1.5, 0, z);
    b.box(roof, [2.2, 0.12, 1.2], [door, 3.15, z + 0.55], [0.3, 0, 0]);
  }
  if (H > 4) for (const x of [-1.8, 1.8]) window(x, 4.2, 1.2, 0, z);
  for (const f of [-1, 1]) window(0.4, 2.1, 1.5, f, W / 2);
  if (fine) {
    b.cylinder(DARK_WOOD, [0.45, 0.4, 1], [-W / 2 + 0.6, 0.8, z + 0.6], undefined, 10).cylinder(BRASS, [0.1, 0.1, H], [W / 2 - 0.35, 0.4 + H / 2, z + 0.14], undefined, 6);
  }
}

/** The tower only; its sails turn, so they are a mesh of their own. */
function windmill(b: Batch) {
  b.cylinder(STONE, [2.7, 2.9, 3.4], [0, -0.6, 0], undefined, 12).cylinder(CREAM, [1.6, 2.5, 8.6], [0, 5.4, 0], undefined, 12);
  for (const y of [3.4, 7.4]) b.cylinder(GREEN, [2.62 - y * 0.105, 2.7 - y * 0.105, 0.3], [0, y, 0], undefined, 12);
  b.cylinder(WOOD, [2.35, 2.35, 0.2], [0, 9.6, 0], undefined, 12).cone(RED, 2.1, 2.2, [0, 10.8, 0], 12).ball(BRASS, 0.24, [0, 12, 0], [1, 1, 1], 1);
  b.box(GREEN, [1.5, 2.5, 0.4], [0, 2.3, 2.3]).box(DARK_WOOD, [1.15, 2.2, 0.5], [0, 2.2, 2.32]).box(CREAM, [1, 1.1, 0.4], [0, 6, 1.95]).box(GLASS, [0.8, 0.9, 0.5], [0, 6, 1.95]);
  b.cylinder(DARK_WOOD, [0.22, 0.22, 1.6], [0, 9.2, 1.9], [FLAT, 0, 0], 8);
}
export const SAILS_AT = { y: 9.2, z: 2.75 };
export function sails(b: Batch) {
  b.cylinder(BRASS, [0.5, 0.5, 0.4], [0, 0, 0], [FLAT, 0, 0], 12);
  for (let i = 0; i < 4; i++) {
    b.from({ turn: [0, 0, i * FLAT] }).box(DARK_WOOD, [0.18, 5.6, 0.16], [0, 2.9, 0]);
    b.box(CREAM, [1.15, 4.1, 0.05], [0.66, 3.5, 0.02], [0, 0.2, 0]).box(RED, [1.15, 0.5, 0.07], [0.66, 5.3, 0.02], [0, 0.2, 0]);
    for (let k = 0; k < 5; k++) b.box(DARK_WOOD, [1.2, 0.07, 0.1], [0.66, 1.6 + k * 0.95, 0.04], [0, 0.2, 0]);
  }
}

function scaffold(b: Batch) {
  for (const x of [-2.4, 0, 2.4]) for (const z of [-0.9, 0.9]) b.cylinder(STEEL, [0.07, 0.07, 6.6], [x, 2.9, z], undefined, 6);
  for (const y of [2, 4.1]) {
    b.box(WOOD, [5.2, 0.12, 1.9], [0, y, 0]);
    for (const z of [-0.9, 0.9]) b.box(STEEL, [5, 0.08, 0.08], [0, y + 0.95, z]);
  }
  for (const s of [-1.2, 1.2]) b.box(STEEL, [0.07, 3.1, 0.07], [s, 3, 0.95], [0, 0, s > 0 ? 0.85 : -0.85]);
  b.box(0xd6cdb8, [4.6, 3.6, 0.5], [0, 1.6, -0.3]).box(BRICK, [4.6, 1, 0.52], [0, 0.5, -0.3]).box(BLUE, [1.6, 1.5, 0.05], [1.4, 5.2, 0.95]);
}

/** Runs from the shore out over the water (+Z), with a boat alongside. */
function pier(b: Batch, tint: number, fine: boolean) {
  for (let i = 0; i < 17; i++) b.box(i % 3 ? WOOD : 0xb58148, [2.6, 0.12, 0.66], [0, 0.72, -2 + i * 0.72]);
  for (let z = -1; z <= 9; z += 3.3) for (const x of [-1.25, 1.25]) b.cylinder(DARK_WOOD, [0.16, 0.18, 4], [x, -0.3, z], undefined, 8).cylinder(CREAM, [0.2, 0.2, 0.14], [x, 1.72, z], undefined, 8);
  const hull = [RED, GREEN, BLUE, MUSTARD][tint % 4];
  b.extrude(hull, [[-0.9, 0.55], [-0.6, -0.25], [0.6, -0.25], [0.9, 0.55]], 3.6, [3.1, 0.2, 3]);
  b.cylinder(hull, [1.04, 0.7, 0.8], [3.1, 0.35, 6.6], undefined, 12).box(WOOD, [1.5, 0.1, 0.4], [3.1, 0.78, 4]).box(WOOD, [1.5, 0.1, 0.4], [3.1, 0.78, 5.6]).box(CREAM, [1.95, 0.12, 3.6], [3.1, 0.7, 4.8]);
  if (tint % 2) b.cylinder(DARK_WOOD, [0.07, 0.09, 5], [3.1, 3, 5.4], undefined, 6).extrude(CREAM, [[0, 0], [2.4, 0], [0, 3.8]], 0.05, [3.12, 1.4, 5.3], [0, FLAT, 0]);
  if (fine) b.cylinder(WOOD, [0.4, 0.36, 0.9], [-0.7, 1.2, 8.6], undefined, 10).cylinder(STEEL, [0.42, 0.42, 0.08], [-0.7, 1.35, 8.6], undefined, 10);
}

function crate(b: Batch, x: number, y: number, z: number, size: number, turn: number, fine: boolean) {
  const e = (size / 2) * 0.94, t = size * 0.12, cy = y + size / 2;
  b.box(WOOD, [size * 0.94, size * 0.94, size * 0.94], [x, cy, z], [0, turn, 0]);
  if (!fine) return;
  const c = Math.cos(turn), s = Math.sin(turn);
  const on = (dx: number, dy: number, dz: number): [number, number, number] => [x + dx * c + dz * s, cy + dy, z - dx * s + dz * c];
  for (const i of [-e, e]) for (const j of [-e, e]) b.box(DARK_WOOD, [size, t, t], on(0, i, j), [0, turn, 0]).box(DARK_WOOD, [t, size, t], on(i, 0, j), [0, turn, 0]).box(DARK_WOOD, [t, t, size], on(i, j, 0), [0, turn, 0]);
}
function crates(b: Batch, _: number, fine: boolean) {
  crate(b, -0.7, -0.1, 0.1, 1.5, 0.1, fine);
  crate(b, 0.9, -0.1, -0.2, 1.2, -0.2, fine);
  crate(b, -0.5, 1.4, 0, 1, 0.5, fine);
  b.cylinder(BLUE, [0.42, 0.42, 1.1], [0.7, 0.5, 1.1], undefined, 12).cylinder(BRASS, [0.45, 0.45, 0.1], [0.7, 0.75, 1.1], undefined, 12);
}

function logs(b: Batch) {
  for (const [x, y] of [[-0.9, 0.4], [0, 0.4], [0.9, 0.4], [-0.45, 1.1], [0.45, 1.1]]) b.cylinder(0x7a5433, [0.4, 0.4, 4], [x, y, 0], [FLAT, 0, 0], 10).cylinder(0xd9b27c, [0.32, 0.32, 4.06], [x, y, 0], [FLAT, 0, 0], 10);
}

function cart(b: Batch, tint: number) {
  b.box(ROOFS[tint % 5], [1.7, 0.7, 2.4], [0, 1, 0]).box(WOOD, [1.5, 0.1, 2.2], [0, 1.36, 0]);
  for (const x of [-1, 1]) b.cylinder(DARK_WOOD, [0.62, 0.62, 0.14], [x, 0.62, 0.2], [0, 0, FLAT], 14).cylinder(BRASS, [0.18, 0.18, 0.2], [x, 0.62, 0.2], [0, 0, FLAT], 8);
  for (const x of [-0.6, 0.6]) b.box(DARK_WOOD, [0.1, 0.1, 1.7], [x, 0.85, -1.9], [0.15, 0, 0]);
  for (let i = 0; i < 6; i++) b.ball([0xd9503f, 0xe89a3c, 0x7fae4c][(i + tint) % 3], 0.32, [((i % 3) - 1) * 0.5, 1.6, i < 3 ? -0.5 : 0.4], [1, 1, 1], 1);
}

function bench(b: Batch) {
  for (const z of [-0.18, 0.02, 0.22]) b.box(WOOD, [2.2, 0.08, 0.16], [0, 0.55, z]);
  for (const y of [0.85, 1.08]) b.box(WOOD, [2.2, 0.16, 0.08], [0, y, -0.34]);
  for (const x of [-0.85, 0.85]) b.box(GREEN, [0.1, 0.8, 0.5], [x, 0.18, 0]).box(GREEN, [0.1, 0.7, 0.1], [x, 0.85, -0.38]);
}

function barrier(b: Batch) {
  for (let i = 0; i < 5; i++) b.box(i % 2 ? CREAM : RED, [0.58, 0.32, 0.1], [(i - 2) * 0.58, 0.95, 0]);
  for (const x of [-1.2, 1.2]) b.box(DARK_WOOD, [0.14, 1.4, 0.14], [x, 0.5, 0]).box(DARK_WOOD, [0.16, 0.12, 0.9], [x, 0.06, 0]);
}

function lamp(b: Batch) {
  b.cylinder(GREEN, [0.24, 0.32, 1], [0, 0.2, 0], undefined, 10).cylinder(GREEN, [0.08, 0.12, 5], [0, 2.8, 0], undefined, 8);
  b.box(GREEN, [0.1, 0.1, 1.7], [0, 5.2, 0.75]).cone(BRASS, 0.52, 0.42, [0, 5.08, 1.5], 12).ball(0xfff1c9, 0.25, [0, 4.8, 1.5], [1, 1, 1], 1);
}

export const SIGN = { width: 3.6, height: 1.5, y: 3.1, z: 0.13 };
export const AREA_COLORS = [RED, GREEN, 0x9a5b13, BLUE, 0x7a3f6b, 0x1f6f78];
function sign(b: Batch, area: number) {
  const color = AREA_COLORS[area];
  for (const x of [-1.6, 1.6]) b.box(color, [0.24, 5, 0.24], [x, 1.9, 0]).ball(BRASS, 0.2, [x, 4.5, 0], [1, 1, 1], 1);
  b.box(color, [SIGN.width + 0.3, SIGN.height + 0.3, 0.2], [0, SIGN.y, 0]);
  b.extrude(MUSTARD, gearOutline(12, 0.55), 0.16, [0, SIGN.y + 1.35, -0.08]);
}

const PETALS = [0xf3e8dc, 0xe9c46a, 0xd98a8a];
/** A weathered boulder with no hard facets. */
function boulder(seed: number) {
  const g = new SphereGeometry(1, 14, 10), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed) + 0.09 * Math.sin(y * 6 + x * 5 + seed);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}
const rock: Draw = (b, tint) => {
  b.add(boulder(tint), 0xb5a98f, { at: [0, 0.05, 0], scale: [1.05, 0.62, 0.85] }).add(boulder(tint + 2), 0x9a917f, { at: [0.95, -0.05, 0.5], scale: [0.45, 0.32, 0.5] });
};
const flowers: Draw = (b, tint) => {
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, d = 0.24 * Math.sqrt(i), x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.26 + (i % 4) * 0.07;
    b.cone(0x5f9150, 0.025, h, [x, h / 2, z], 3).ball(PETALS[tint % 3], 0.05, [x, h, z], [1, 0.6, 1], 0);
  }
};

/** Plants, which Grove draws all of a kind at once. */
export type Plant = "round" | "pine" | "oil" | "bush" | "tuft";
export const isPlant = (kind: ThingKind): kind is Plant => kind === "round" || kind === "pine" || kind === "oil" || kind === "bush" || kind === "tuft";
export const DRAW: Record<Exclude<ThingKind, Plant>, Draw> = {
  house, windmill, waterTower, scaffold, pier, crates, logs, cart, bench, barrier, lamp, sign, rock, flowers,
};
