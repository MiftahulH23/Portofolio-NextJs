import { BufferGeometry, type Camera, Color, Euler, Float32BufferAttribute, type Group, type Material, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { nodeOf } from "../instances";

export const PALM_URL = "/models/oil-palm.glb";
/** What each paint of the model stands for, by part. */
const COLOURS: Record<string, Record<string, number>> = {
  trunk: { wood_dark: 0x54402e, wood: 0x8a6a44 },
  frond: { paint_green: 0x55742f, paint_mustard: 0x8d8a45 },
  bunch: { paint_red: 0xb8391c, paint_mustard: 0xd0661f, rubber: 0x2a1614, wood: 0x9a7848, wood_dark: 0x4a2418 },
};
const DRY = { paint_green: 0x8a7440, paint_mustard: 0x8a7440 };

/** One part of the model as a single geometry with its colours written into the corners. The caller disposes it. */
export function piece(model: Group, name: string, colours = COLOURS[name.replace("_fine", "")]): BufferGeometry {
  const node = nodeOf(model, name), parts: BufferGeometry[] = [], v = new Vector3(), c = new Color();
  model.updateMatrixWorld(true);
  const back = node.matrixWorld.clone().invert();
  node.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const from = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), place = back.clone().multiply(o.matrixWorld), n = from.getAttribute("position").count;
    c.set(colours[(o.material as Material).name] ?? 0x8a6a44);
    const position: number[] = [], normal: number[] = [], color: number[] = [];
    for (let i = 0; i < n; i++) {
      position.push(...v.fromBufferAttribute(from.getAttribute("position"), i).applyMatrix4(place).toArray());
      normal.push(...v.fromBufferAttribute(from.getAttribute("normal"), i).transformDirection(place).toArray());
      color.push(c.r, c.g, c.b);
    }
    for (const key of Object.keys(from.attributes)) from.deleteAttribute(key);
    from.setAttribute("position", new Float32BufferAttribute(position, 3)).setAttribute("normal", new Float32BufferAttribute(normal, 3)).setAttribute("color", new Float32BufferAttribute(color, 3));
    from.clearGroups();
    parts.push(from);
  });
  const all = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return all;
}

export const FRONDS = 22;
const GOLDEN = 2.39996, ONE = new Vector3(1, 1, 1);
const placed = (turn: number, at: Vector3, tilt: number, scale = 1) => new Matrix4().makeRotationY(turn).multiply(new Matrix4().compose(at, new Quaternion().setFromEuler(new Euler(tilt, 0, 0)), ONE.clone().multiplyScalar(scale)));
/** Where frond `i` grows, from the young ones that stand up to the old ones that hang. */
function growth(i: number) {
  const age = i / (FRONDS - 1);
  return { dry: age > 0.9, place: placed(i * GOLDEN, new Vector3(0, 3.62 - 0.42 * age, 0.1 + 0.27 * Math.min(1, 1.3 * age)), 1.72 * age - 1.12, 0.82 + 0.18 * Math.min(1, 3 * age)) };
}
const fruitAt = (i: number) => placed(i * 1.2566 + 0.3, new Vector3(0, i % 2 ? 3.3 : 3.2, 0.64), 0.35);

/** A thin leaf is lit from both sides, so its light comes mostly from above, as on the other trees. */
function soft(v: Vector3) {
  if (v.y < 0) v.negate();
  v.multiplyScalar(0.6);
  return v.setY(v.y + 0.5).normalize();
}
function softened(leaf: BufferGeometry) {
  const n = leaf.getAttribute("normal"), v = new Vector3();
  for (let i = 0; i < n.count; i++) n.setXYZ(i, ...soft(v.fromBufferAttribute(n, i)).toArray());
  return leaf;
}

/** A whole tree: the young fronds stand up, the old ones hang and dry, and the fruit sits where they begin. */
export function palmTree(model: Group): BufferGeometry {
  const parts = [piece(model, "trunk")], frond = piece(model, "frond"), dry = piece(model, "frond", DRY), bunch = piece(model, "bunch");
  for (let i = 0; i < FRONDS; i++) {
    const { dry: old, place } = growth(i);
    parts.push(softened((old ? dry : frond).clone().applyMatrix4(place)));
  }
  for (let i = 0; i < 5; i++) parts.push(bunch.clone().applyMatrix4(fruitAt(i)));
  const tree = mergeGeometries(parts);
  for (const g of [...parts, frond, dry, bunch]) g.dispose();
  return tree;
}

/** The colours of the other trees' picture where it is plain, so that this tree can share their material. */
const SOLID = [0.75, 0.25];

/** The same tree for further away: every leaflet a single triangle. `rich` 1 is for the middle distance, less for far. */
export function palmSketch(rich: number): BufferGeometry {
  const position: number[] = [], color: number[] = [], leaf: number[] = [], c = new Color(), leaflets = Math.round(28 * rich), sides = rich < 1 ? 5 : 8;
  const spine = (t: number) => new Vector3(0, 2.3 * t - 2.5 * t * t, 4.1 * t);
  const corner = (p: Vector3, shade: number) => {
    position.push(p.x, p.y, p.z);
    color.push(c.r * shade, c.g * shade, c.b * shade);
  };
  for (let i = 0; i < FRONDS; i++) {
    const { dry, place } = growth(i), from = position.length / 3;
    c.set(dry ? DRY.paint_green : COLOURS.frond.paint_green);
    for (let k = 0; k < leaflets; k++) for (const side of [-1, 1]) {
      const t = 0.17 + (0.8 * (k + (side > 0 ? 0.5 : 0))) / leaflets, long = 1.02 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.72)), wide = 0.4 / leaflets + 0.006, uneven = ((k * 7) % 3) * 0.16 - 0.2;
      for (const [p, shade] of [[spine(t - wide), 0.42], [spine(t + wide), 0.42], [spine(t).add(new Vector3(side * long, uneven, 0.42)), 0.62]] as const) corner(p.applyMatrix4(place), shade);
    }
    leaf.push(from, position.length / 3);
    // The stalk, and the rib that shows from below.
    c.set(dry ? DRY.paint_mustard : COLOURS.frond.paint_mustard);
    for (const [a, b, w] of [[0, 0.3, 0.09], [0.3, 0.75, 0.05]]) for (const [t, x] of [[a, -w], [a, w], [b, 0]]) corner(spine(t).setX(x).applyMatrix4(place), 1);
  }
  // A trunk that widens at the foot, rough by its shades, and the fruit as dark lumps.
  const rings: [number, number][] = [[-0.5, 0.62], [0.5, 0.52], [2.4, 0.5], [3.6, 0.6]];
  for (let j = 0; j < 3; j++) for (let k = 0; k < sides; k++) {
    const at = (r: number, n: number) => new Vector3(Math.cos((n / sides) * Math.PI * 2) * rings[r][1], rings[r][0], Math.sin((n / sides) * Math.PI * 2) * rings[r][1]);
    c.set((j + k) % 3 ? COLOURS.trunk.wood_dark : 0x6b5236);
    for (const p of [at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k), at(j + 1, k + 1), at(j, k + 1)]) corner(p, 0.9);
  }
  for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) {
    const place = fruitAt(i), at = (n: number) => new Vector3(Math.cos((n * Math.PI) / 2) * 0.27, 0, Math.sin((n * Math.PI) / 2) * 0.27);
    c.set(k % 2 ? 0x7c2415 : COLOURS.bunch.paint_red);
    for (const y of [0.32, -0.32]) for (const p of y > 0 ? [at(k + 1), at(k), new Vector3(0, y, 0)] : [at(k), at(k + 1), new Vector3(0, y, 0)]) corner(p.applyMatrix4(place), 0.6);
  }
  const g = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(position, 3)).setAttribute("color", new Float32BufferAttribute(color, 3));
  g.setAttribute("uv", new Float32BufferAttribute(position.slice(0, (position.length / 3) * 2).map((_, i) => SOLID[i % 2]), 2));
  g.computeVertexNormals();
  const normal = g.getAttribute("normal"), v = new Vector3();
  for (let f = 0; f < leaf.length; f += 2) for (let i = leaf[f]; i < leaf[f + 1]; i++) {
    v.fromBufferAttribute(normal, i);
    normal.setXYZ(i, ...soft(v).toArray());
  }
  return g;
}

/** Trees this far behind the camera's plane still count as in view, as their crowns may reach into it. */
export const BEHIND = 4;
/** How far the finest trees go: up to `most`, but no further than leaves `count` of them in view. */
export function reachOf(places: readonly Matrix4[], camera: Camera, most: number, count: number) {
  const way = camera.getWorldDirection(new Vector3()), at = new Vector3(), near: number[] = [];
  for (const place of places) {
    const d = at.setFromMatrixPosition(place).sub(camera.position).length();
    if (d < most && at.dot(way) >= -BEHIND) near.push(d);
  }
  return near.length > count ? near.sort((a, b) => a - b)[count] : most;
}
