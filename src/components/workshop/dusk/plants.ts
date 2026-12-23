import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, SRGBColorSpace, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32, type Rand } from "@/world/random";

/** One sheet: leaves top left, a palm frond top right, grass bottom left, plain bark bottom right. */
export function plantSheet() {
  const S = 1024, H = S / 2, cv = document.createElement("canvas"), rand = mulberry32(3);
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  const shade = (v: number) => `rgb(${v},${v},${v})`;
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.45, -w, l, 0);
    g.quadraticCurveTo(l * 0.45, w, 0, 0);
    g.fillStyle = shade(v);
    g.fill();
    g.restore();
  };
  for (let i = 0; i < 95; i++) {
    const a = rand() * 6.28, d = Math.sqrt(rand()) * 170;
    leaf(H / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, a + (rand() - 0.5) * 1.8, 46 + rand() * 26, 13 + rand() * 7, 130 + (i / 95) * 95 + rand() * 30);
  }
  g.lineWidth = 7;
  g.strokeStyle = shade(170);
  g.beginPath();
  g.moveTo(H + 6, H / 2);
  g.lineTo(S - 14, H / 2);
  g.stroke();
  for (let i = 0; i < 46; i++) {
    const t = i / 46, x = H + 22 + t * (H - 60), l = 225 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.82)) ** 0.7;
    for (const s of [-1, 1]) leaf(x, H / 2, s * (1.05 - t * 0.55), l, 7.5, 150 + rand() * 90);
  }
  for (let i = 0; i < 24; i++) {
    const x = 90 + (i / 23) * (H - 180), h = 230 + rand() * 250, bend = (x - H / 2) * 0.35 + (rand() - 0.5) * 90, w = 5 + rand() * 4;
    const f = g.createLinearGradient(0, S, 0, S - h);
    f.addColorStop(0, shade(205));
    f.addColorStop(1, shade(225 + rand() * 30));
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(x - w, S);
    g.quadraticCurveTo(x, S - h * 0.6, x + bend, S - h);
    g.quadraticCurveTo(x + w, S - h * 0.5, x + w, S);
    g.fill();
  }
  g.fillStyle = "#ffffff";
  g.fillRect(H + 8, H + 8, H - 8, H - 8);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

class Plant {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = [];
  corner(at: Vector3, normal: Vector3, u: number, v: number, c: Color, k: number) {
    this.p.push(at.x, at.y, at.z);
    this.n.push(normal.x, normal.y, normal.z);
    this.u.push(u, v);
    this.c.push(c.r * k, c.g * k, c.b * k);
  }
  build(solid: BufferGeometry[] = []) {
    const g = new BufferGeometry();
    for (const [name, list, size] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(list, size));
    return this.p.length ? mergeGeometries([g, ...solid]) : mergeGeometries(solid);
  }
}
const SUN_SIDE = new Vector3(0, 1, 0);
/** A square of leaves at `at`, turned at random, lit as part of the crown around `middle`. */
function card(b: Plant, r: Rand, at: Vector3, middle: Vector3, size: number, color: Color, k: number) {
  const out = at.clone().sub(middle).normalize(), normal = out.clone().addScaledVector(SUN_SIDE, 0.35).normalize();
  const facing = out.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5)).normalize();
  const right = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(facing).normalize().multiplyScalar(size / 2), up = facing.cross(right.clone().normalize()).multiplyScalar(size / 2);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) b.corner(at.clone().addScaledVector(right, x).addScaledVector(up, y), normal, 0.005 + ((x + 1) / 2) * 0.49, 0.505 + ((y + 1) / 2) * 0.49, color, k);
}
function trunk(from: Vector3, to: Vector3, r0: number, r1: number, color: number, sides = 7) {
  const way = to.clone().sub(from), g = new CylinderGeometry(r1, r0, way.length(), sides, 1, true).translate(0, way.length() / 2, 0).toNonIndexed();
  const turn = new Vector3(0, 1, 0).cross(way.clone().normalize()), a = Math.asin(Math.min(1, turn.length())), axis = a > 1e-4 ? turn.normalize() : new Vector3(1, 0, 0);
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), v = new Vector3(), c = new Color(color), colors: number[] = [], uv: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyAxisAngle(axis, a).add(from);
    pos.setXYZ(i, v.x, v.y, v.z);
    v.fromBufferAttribute(nor, i).applyAxisAngle(axis, a);
    nor.setXYZ(i, v.x, v.y, v.z);
    colors.push(c.r, c.g, c.b);
    uv.push(0.75, 0.25);
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g as BufferGeometry;
}
const BARK = 0x4a3a2c;
const GREENS = [0x6d8036, 0x567039, 0x8f8a38];

/** A spreading shade tree. `rich` 1 is for close by, less for far away. */
export function shadeTree(variant: number, rich: number) {
  const r = mulberry32(40 + variant), b = new Plant(), solid: BufferGeometry[] = [], fork = new Vector3((r() - 0.5) * 0.5, 2.5, (r() - 0.5) * 0.5);
  solid.push(trunk(new Vector3(0, -0.6, 0), fork, 0.36, 0.22, BARK));
  const middle = new Vector3(0, 3.6, 0), n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * 6.28 + r(), wide = i === n - 1 ? 0.2 : 1.6 + r() * 0.5, c = new Vector3(Math.cos(a) * wide, i === n - 1 ? 5.9 : 4.1 + r() * 1.1, Math.sin(a) * wide), size = 1.25 + r() * 0.4;
    solid.push(trunk(fork, c, 0.15, 0.05, BARK, 5));
    const cards = Math.round(30 * rich);
    for (let k = 0; k < cards; k++) {
      const y = 1 - (2 * (k + 0.5)) / cards, a2 = k * 2.4 + i, s = Math.sqrt(1 - y * y), d = size * (0.72 + r() * 0.36);
      const at = new Vector3(c.x + Math.cos(a2) * s * d, c.y + y * d * 0.72, c.z + Math.sin(a2) * s * d);
      const tone = new Color(GREENS[variant % 3]).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.04);
      card(b, r, at, middle, 1.25 / Math.sqrt(rich), tone, 0.55 + 0.6 * Math.min(1, Math.max(0, (at.y - 2.8) / 3.6)));
    }
  }
  return b.build(solid);
}

/** A coconut palm leaning a little. */
export function palm(variant: number, rich: number) {
  const r = mulberry32(70 + variant), b = new Plant(), solid: BufferGeometry[] = [], lean = 1 + r(), high = 8.2 + r() * 1.6;
  let last = new Vector3(0, -0.6, 0);
  const steps = rich < 1 ? 3 : 7;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, next = new Vector3(lean * t * t, high * t, 0);
    solid.push(trunk(last, next, 0.24 - (t - 1 / steps) * 0.1, 0.225 - t * 0.1, 0x6b5a48, rich < 1 ? 5 : 8));
    last = next;
  }
  const fronds = rich < 1 ? 10 : 17, bits = rich < 1 ? 3 : 6;
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.4 + r() * 0.3, rise = 0.95 - (i / fronds) * 1.25, long = 3.5 + r() * 0.8, side = new Vector3(-Math.sin(a), 0, Math.cos(a)), tone = new Color(i > fronds * 0.75 ? 0x9a8238 : 0x6b8038);
    const spine = Array.from({ length: bits + 1 }, (_, k) => {
      const t = k / bits;
      return new Vector3(last.x + Math.cos(a) * long * t * (1 - 0.22 * t), last.y + long * (rise * t - 1.05 * t * t), last.z + Math.sin(a) * long * t * (1 - 0.22 * t));
    });
    for (let k = 0; k < bits; k++) for (const s of [-1, 1]) {
      const wide = (t: number) => 0.85 * (1 - 0.25 * t), t0 = k / bits, t1 = (k + 1) / bits, e = (p: Vector3, t: number) => p.clone().addScaledVector(side, s * wide(t)).setY(p.y - 0.42 * wide(t));
      const q: [Vector3, number, number][] = [[spine[k], t0, 0], [spine[k + 1], t1, 0], [e(spine[k + 1], t1), t1, 1], [spine[k], t0, 0], [e(spine[k + 1], t1), t1, 1], [e(spine[k], t0), t0, 1]];
      const normal = side.clone().multiplyScalar(s * 0.45).add(new Vector3(Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4)).normalize();
      for (const [p, t, edge] of q) b.corner(p, normal, 0.505 + t * 0.488, 0.75 + s * edge * 0.24, tone, 0.75 + t * 0.4);
    }
  }
  return b.build(solid);
}

/** An oil palm: a stout trunk with the stubs of cut fronds, a wide drooping crown, and fruit where the fronds begin. */
export function oilPalm(variant: number, rich: number) {
  const r = mulberry32(120 + variant), b = new Plant(), solid: BufferGeometry[] = [], high = 3.4 + variant * 0.7, far = rich < 1, top = new Vector3(0, high, 0);
  solid.push(trunk(new Vector3(0, -0.6, 0), new Vector3(0, high * 0.5, 0), 0.5, 0.4, 0x4d3f30, far ? 5 : 9), trunk(new Vector3(0, high * 0.5, 0), top, 0.44, 0.5, 0x57482f, far ? 5 : 9));
  if (!far) for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 0.5 + (i / 16) * (high - 0.6), out = new Vector3(Math.cos(a), 0, Math.sin(a));
    solid.push(trunk(out.clone().multiplyScalar(0.36).setY(y), out.clone().multiplyScalar(0.62).setY(y + 0.34), 0.11, 0.05, 0x5f5036, 4));
  }
  for (let i = 0; i < (far ? 3 : 6); i++) {
    const a = i * 1.05 + variant, at = new Vector3(Math.cos(a) * 0.52, high - 0.12, Math.sin(a) * 0.52);
    solid.push(trunk(at.clone().setY(at.y - 0.3), at.clone().setY(at.y + 0.3), 0.26, 0.12, i % 3 ? 0x8a3a1e : 0x4a2018, far ? 4 : 6));
  }
  const fronds = far ? 11 : 22, bits = far ? 3 : 5;
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.4 + r() * 0.25, age = i / fronds, rise = 1.25 - age * 1.35, long = 4 + r() * 0.7, side = new Vector3(-Math.sin(a), 0, Math.cos(a)), tone = new Color(age > 0.88 ? 0x86793a : 0x4f6b34).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.03);
    const spine = Array.from({ length: bits + 1 }, (_, k) => {
      const t = k / bits;
      return new Vector3(Math.cos(a) * long * t * (1 - 0.2 * t), top.y + long * (rise * t - 1.02 * t * t), Math.sin(a) * long * t * (1 - 0.2 * t));
    });
    const wide = (t: number) => 0.8 * (1 - 0.3 * t), normal = (s: number) => side.clone().multiplyScalar(s * 0.45).add(new Vector3(Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4)).normalize();
    for (let k = 0; k < bits; k++) for (const s of [-1, 1]) {
      const t0 = k / bits, t1 = (k + 1) / bits, e = (p: Vector3, t: number) => p.clone().addScaledVector(side, s * wide(t)).setY(p.y - 0.34 * wide(t));
      const q: [Vector3, number, number][] = [[spine[k], t0, 0], [spine[k + 1], t1, 0], [e(spine[k + 1], t1), t1, 1], [spine[k], t0, 0], [e(spine[k + 1], t1), t1, 1], [e(spine[k], t0), t0, 1]];
      for (const [p, t, edge] of q) b.corner(p, normal(s), 0.505 + t * 0.488, 0.75 + s * edge * 0.24, tone, 0.7 + t * 0.45);
    }
  }
  return b.build(solid);
}

export function shrub(variant: number) {
  const r = mulberry32(90 + variant), b = new Plant(), middle = new Vector3(0, -0.2, 0);
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4, d = 0.9 * Math.sqrt((k + 0.5) / 26), at = new Vector3(Math.cos(a) * d, 0.25 + 0.55 * (1 - d * d), Math.sin(a) * d);
    card(b, r, at, middle, 0.75, new Color(GREENS[(variant + 1) % 3]), 0.5 + at.y * 0.7);
  }
  return b.build();
}

/** Two crossed cards of blades. */
export function grass() {
  const b = new Plant(), c = new Color(0x7d8c42), up = new Vector3(0, 1, 0);
  for (const a of [0.3, 1.87]) {
    const x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4;
    for (const [s, h] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) b.corner(new Vector3(x * s, h * 0.55 - 0.03, z * s), up, 0.01 + ((s + 1) / 2) * 0.48, 0.002 + h * 0.48, c, 0.8 + h * 0.55);
  }
  return b.build();
}
