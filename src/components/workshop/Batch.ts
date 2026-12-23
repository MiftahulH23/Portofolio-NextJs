import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, Shape, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { age } from "./dusk/look";

type V3 = [number, number, number];
interface Placement { at?: V3; turn?: V3; scale?: V3 | number }

function matrix({ at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Placement) {
  const s = typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn, "YXZ")), s);
}

/** Collects many small shapes, tinted per vertex, into one geometry and so one draw call. */
export class Batch {
  private parts: BufferGeometry[] = [];
  private base = new Matrix4();

  /** `maxSides` caps how round things get, for what is far away or drawn on slower devices. */
  constructor(private maxSides = Infinity) {}

  /** Later shapes are placed relative to this spot. */
  from(p: Placement) {
    this.base = matrix(p);
    return this;
  }

  add(source: BufferGeometry, color: number, p: Placement = {}) {
    const g = source.index ? source.toNonIndexed() : source;
    g.deleteAttribute("uv");
    g.clearGroups();
    g.applyMatrix4(new Matrix4().multiplyMatrices(this.base, matrix(p)));
    const c = age(new Color(color), color), count = g.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  box = (color: number, size: V3, at: V3, turn?: V3) => this.add(new BoxGeometry(...size), color, { at, turn });
  cylinder = (color: number, [top, bottom, height]: V3, at: V3, turn?: V3, sides = 16) => this.add(new CylinderGeometry(top, bottom, height, Math.min(sides, this.maxSides)), color, { at, turn });
  cone = (color: number, radius: number, height: number, at: V3, sides = 16) => this.add(new ConeGeometry(radius, height, Math.min(sides, this.maxSides)), color, { at });
  ball = (color: number, radius: number, at: V3, scale: V3 = [1, 1, 1], detail = 2) => this.add(new IcosahedronGeometry(radius, this.maxSides < 8 ? 0 : detail), color, { at, scale });
  /** A flat outline in x and y, given depth along z. */
  extrude = (color: number, outline: [number, number][], depth: number, at: V3, turn?: V3) =>
    this.add(new ExtrudeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y))), { depth, bevelEnabled: false }), color, { at, turn });

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((g) => g.dispose());
    this.parts = [];
    return merged;
  }
}
