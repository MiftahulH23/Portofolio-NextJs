import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LookId } from "@/world/workshop/villagers";
import type { Part } from "../character/poses";

/** From the bottom up: height, half width, half depth, and how far forward its middle is; all measured from the joint. */
type Ring = [y: number, x: number, z: number, forward?: number];

const WHITE = new Color(1, 1, 1);
function paint(g: BufferGeometry, color: Color) {
  const n = g.getAttribute("position").count, colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  return g;
}

/** A smooth shape through oval rings, closed at both ends. */
function loft(rings: readonly Ring[], sides: number): BufferGeometry {
  const [first, last] = [rings[0], rings[rings.length - 1]], all: Ring[] = [[first[0], 0.001, 0.001, first[3]], ...rings, [last[0], 0.001, 0.001, last[3]]];
  const position: number[] = [], index: number[] = [];
  all.forEach(([y, rx, rz, forward = 0], k) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      position.push(Math.sin(a) * rx, y, Math.cos(a) * rz + forward);
      if (!k) continue;
      const p = k * sides + i, q = k * sides + ((i + 1) % sides), under = p - sides, beside = q - sides;
      if (k > 1) index.push(under, beside, p);
      if (k < all.length - 1) index.push(beside, q, p);
      else index[index.length - 1] = q;
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return paint(g, WHITE);
}
/** A small block; `shade` darkens the paint of the part it belongs to. */
const block = (size: [number, number, number], at: [number, number, number], shade = 1) => paint(new BoxGeometry(...size).translate(...at), new Color(shade, shade, shade));

const RINGS = {
  hips: [[-0.15, 0.1, 0.09], [-0.07, 0.165, 0.118], [0.05, 0.166, 0.116], [0.19, 0.146, 0.102]],
  chest: [[-0.1, 0.168, 0.12], [0.02, 0.157, 0.112], [0.16, 0.17, 0.122], [0.29, 0.19, 0.122], [0.37, 0.18, 0.106], [0.415, 0.105, 0.078], [0.43, 0.062, 0.06]],
  skull: [[-0.04, 0.053, 0.055, -0.005], [0.05, 0.05, 0.056, 0], [0.066, 0.042, 0.066, 0.022], [0.1, 0.064, 0.084, 0.018], [0.17, 0.076, 0.096, 0.01], [0.24, 0.072, 0.093, 0.002], [0.285, 0.046, 0.062, -0.004]],
  hair: [[0.11, 0.07, 0.052, -0.05], [0.18, 0.083, 0.082, -0.024], [0.235, 0.085, 0.101, -0.008], [0.285, 0.062, 0.078, -0.01], [0.312, 0.02, 0.026, -0.012]],
  peci: [[0.12, 0.07, 0.05, -0.05], [0.2, 0.082, 0.09, -0.016], [0.215, 0.087, 0.105, -0.003], [0.31, 0.08, 0.098, -0.006]],
  caping: [[0.205, 0.25, 0.25], [0.225, 0.235, 0.235], [0.345, 0.03, 0.03]],
  veil: [[-0.13, 0.19, 0.14, 0], [-0.03, 0.135, 0.11, 0], [0.05, 0.078, 0.082, 0.002], [0.12, 0.088, 0.09, -0.022], [0.2, 0.092, 0.097, -0.018], [0.27, 0.078, 0.088, -0.006], [0.315, 0.025, 0.03, -0.008]],
  sleeve: [[-0.2, 0.064, 0.066], [-0.06, 0.063, 0.066], [0.03, 0.054, 0.058], [0.062, 0.022, 0.03]],
  upperarm: [[-0.36, 0.037, 0.039], [-0.18, 0.045, 0.047], [0.02, 0.046, 0.048]],
  forearm: [[-0.36, 0.027, 0.03], [-0.12, 0.04, 0.042], [0.01, 0.037, 0.039]],
  cuffed: [[-0.34, 0.042, 0.045], [-0.12, 0.05, 0.053], [0.02, 0.048, 0.05]],
  palm: [[-0.175, 0.012, 0.024, 0.008], [-0.09, 0.02, 0.042, 0.006], [0, 0.025, 0.029]],
  thigh: [[-0.57, 0.06, 0.066], [-0.25, 0.079, 0.086], [0.03, 0.09, 0.098]],
  shin: [[-0.5, 0.052, 0.058], [-0.18, 0.06, 0.066, -0.01], [0.02, 0.058, 0.064]],
  calf: [[-0.52, 0.035, 0.042], [-0.17, 0.052, 0.058, -0.014], [0.02, 0.05, 0.056]],
  shoe: [[0, 0.046, 0.14, 0.058], [0.035, 0.048, 0.142, 0.058], [0.07, 0.042, 0.095, 0.025], [0.105, 0.038, 0.046, -0.004]],
  skirt: [[-1.02, 0.215, 0.18], [-0.45, 0.196, 0.155], [0, 0.18, 0.13], [0.16, 0.152, 0.108]],
  tunic: [[-0.44, 0.215, 0.17], [-0.05, 0.188, 0.138], [0.19, 0.164, 0.119]],
} satisfies Record<string, Ring[]>;
export type Shape = keyof typeof RINGS | "apron";
export const SHAPES = [...Object.keys(RINGS), "apron"] as Shape[];

/** One piece of a body or its clothes, hanging from its joint. The caller disposes it. */
export function shapeOf(name: Shape, fine: boolean): BufferGeometry {
  if (name === "apron") return mergeGeometries([block([0.27, 0.46, 0.012], [0, -0.16, 0.158]), block([0.31, 0.03, 0.02], [0, 0.07, 0.13], 0.8)]);
  const rings = RINGS[name] as Ring[], small = ["palm", "forearm", "upperarm", "calf", "shoe", "sleeve", "cuffed"].includes(name);
  if (!fine) return loft(rings.length > 4 ? rings.filter((_, i) => i % 2 === 0 || i === rings.length - 1) : rings, small ? 4 : 5);
  const body = loft(rings, small ? 7 : 10);
  if (name === "palm") return mergeGeometries([body, block([0.02, 0.07, 0.022], [0, -0.055, 0.05])]);
  if (name !== "skull") return body;
  const face = [block([0.022, 0.042, 0.03], [0, 0.155, 0.108], 0.95), block([0.05, 0.009, 0.01], [0, 0.112, 0.1], 0.5)];
  for (const s of [-1, 1]) face.push(block([0.02, 0.011, 0.01], [s * 0.031, 0.182, 0.098], 0.06), block([0.034, 0.007, 0.012], [s * 0.032, 0.203, 0.097], 0.12), block([0.016, 0.05, 0.03], [s * 0.079, 0.165, 0.002], 0.92));
  return mergeGeometries([body, ...face]);
}

export interface Look {
  /** Next to a grown man. */
  height: number;
  skin: number; top: number; bottom: number; shoes: number;
  head: { shape: "hair" | "peci" | "veil"; color: number }; hat?: number;
  long?: true; tunic?: true; skirt?: true; bare?: true; apron?: number;
}
const SKIN = [0xc08a63, 0xa9714b, 0xcf9d78, 0x8f5d3d], BLACK = 0x17120f;
export const LOOKS: Record<LookId, Look> = {
  student: { height: 0.95, skin: SKIN[0], top: 0x4f7f8f, bottom: 0x2b3547, shoes: 0xc9c2b4, head: { shape: "hair", color: BLACK } },
  farmer: { height: 0.94, skin: SKIN[3], top: 0x7d8a5a, bottom: 0x54483a, shoes: 0x3a2c20, head: { shape: "hair", color: BLACK }, hat: 0xc9a865, long: true, bare: true },
  mother: { height: 0.9, skin: SKIN[2], top: 0xa8566a, bottom: 0x6b3547, shoes: 0x4a3530, head: { shape: "veil", color: 0xe0c9b8 }, long: true, tunic: true, skirt: true },
  worker: { height: 0.98, skin: SKIN[1], top: 0xb5652f, bottom: 0x3f4450, shoes: 0x2d2620, head: { shape: "hair", color: BLACK }, long: true },
  teacher: { height: 0.91, skin: SKIN[0], top: 0x3f6d66, bottom: 0x2b2f38, shoes: 0x2b221d, head: { shape: "veil", color: 0x7fa39a }, long: true, tunic: true, skirt: true },
  imam: { height: 0.96, skin: SKIN[0], top: 0xd9d3c4, bottom: 0x35594c, shoes: 0x4a382a, head: { shape: "peci", color: BLACK }, long: true, tunic: true, skirt: true },
  elder: { height: 0.92, skin: SKIN[1], top: 0x8fa3b0, bottom: 0x6a3a35, shoes: 0x4a382a, head: { shape: "peci", color: 0x2a2433 }, long: true, tunic: true, skirt: true },
  cook: { height: 0.9, skin: SKIN[2], top: 0xc08a3a, bottom: 0x4a3b45, shoes: 0x4a3530, head: { shape: "veil", color: 0x8a4a3c }, long: true, apron: 0xd8cfbb },
  guest: { height: 0.96, skin: SKIN[1], top: 0xa33d35, bottom: 0x39425a, shoes: 0x5a4634, head: { shape: "hair", color: BLACK } },
  tea: { height: 0.95, skin: SKIN[1], top: 0xd2b45c, bottom: 0x474036, shoes: 0x3a2c20, head: { shape: "peci", color: BLACK }, apron: 0x3d6a55 },
  cleaner: { height: 0.95, skin: SKIN[3], top: 0xd07a2e, bottom: 0x3a4148, shoes: 0x2d2620, head: { shape: "hair", color: BLACK }, hat: 0xb99a62, long: true },
  banker: { height: 0.97, skin: SKIN[0], top: 0xe6e2d6, bottom: 0x262b38, shoes: 0x1c1816, head: { shape: "hair", color: BLACK }, long: true },
  paddy: { height: 0.94, skin: SKIN[3], top: 0x4d5f7a, bottom: 0x5a4a36, shoes: 0x3a2c20, head: { shape: "hair", color: BLACK }, hat: 0xcdb070, long: true, bare: true },
  planter: { height: 0.9, skin: SKIN[1], top: 0x9a4f45, bottom: 0x3f3a34, shoes: 0x3a2c20, head: { shape: "veil", color: 0xb9a58c }, hat: 0xc2a260, long: true },
  harvester: { height: 0.97, skin: SKIN[1], top: 0x5e7048, bottom: 0x3d3a35, shoes: 0x2a2420, head: { shape: "hair", color: BLACK }, hat: 0xb7985a, long: true },
  loader: { height: 0.96, skin: SKIN[3], top: 0x8a6f4a, bottom: 0x39424d, shoes: 0x2a2420, head: { shape: "hair", color: BLACK } },
  guard: { height: 0.95, skin: SKIN[0], top: 0x3f5470, bottom: 0x6b3f34, shoes: 0x4a382a, head: { shape: "peci", color: BLACK }, long: true, tunic: true, skirt: true },
  brewer: { height: 0.96, skin: SKIN[1], top: 0x6d4a35, bottom: 0x33363c, shoes: 0x2b221d, head: { shape: "hair", color: BLACK }, apron: 0xc9bfa8 },
  grandmother: { height: 0.86, skin: SKIN[0], top: 0x6f5a86, bottom: 0x4a3a30, shoes: 0x4a3530, head: { shape: "veil", color: 0xd9d0c0 }, long: true, tunic: true, skirt: true },
};

/** How much deeper a piece of clothing gets with the feet this far apart: a skirt gives way, and what hangs over it as well. */
export const roomIn = (shape: Shape, spread: number) => (shape === "skirt" || shape === "tunic" ? 1 + 0.6 * spread : 1);

export interface Piece { part: Part; shape: Shape; color: number }
/** What this one is drawn from. Seated, a skirt has nowhere to go and the legs show. */
export function partsOf(look: Look, seated = false): Piece[] {
  const { skin, top, bottom, shoes, head, hat, long, tunic, skirt, bare, apron } = look, robe = skirt && !seated, out: Piece[] = [];
  const add = (part: Part, shape: Shape, color: number) => out.push({ part, shape, color });
  if (robe) add("torso", "skirt", bottom);
  else if (!tunic) add("torso", "hips", bottom);
  if (tunic && !seated) add("torso", "tunic", top);
  if (apron !== undefined) add("torso", "apron", apron);
  add("chest", "chest", top);
  add("head", "skull", skin);
  add("head", head.shape, head.color);
  if (hat !== undefined) add("head", "caping", hat);
  for (const s of ["l", "r"] as const) {
    add(`upperarm_${s}`, "sleeve", top);
    add(`upperarm_${s}`, "upperarm", long ? top : skin);
    add(`forearm_${s}`, long ? "cuffed" : "forearm", long ? top : skin);
    add(`hand_${s}`, "palm", skin);
    // A skirt down to the feet hides the legs, which would come through it at every step.
    if (!robe) {
      add(`thigh_${s}`, "thigh", bottom);
      add(`shin_${s}`, bare ? "calf" : "shin", bare ? skin : bottom);
    }
    add(`foot_${s}`, "shoe", shoes);
  }
  return out;
}
