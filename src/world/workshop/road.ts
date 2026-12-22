export interface Vec3 { x: number; y: number; z: number }
export interface RoadPath { samples: { pos: Vec3; s: number }[]; length: number }
export interface RoadHit {
  /** Distance along the road. */
  s: number;
  pos: Vec3;
  tan: { x: number; z: number };
  /** Signed distance from the centreline; positive on the left of the path's direction. */
  lateral: number;
  /** Rise per horizontal unit in the path's direction. */
  grade: number;
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
const dist = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const flat = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.z - a.z);
/** Reflects b through a: a phantom control point before the first or after the last one. */
const reflect = (a: Vec3, b: Vec3): Vec3 => mix(b, a, 2);

/** Centripetal Catmull-Rom (Barry–Goldman), which never loops or overshoots between uneven points. */
function curvePoint(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, u: number): Vec3 {
  const t1 = Math.sqrt(dist(p0, p1)), t2 = t1 + Math.sqrt(dist(p1, p2)), t3 = t2 + Math.sqrt(dist(p2, p3));
  const t = t1 + (t2 - t1) * u;
  const a1 = mix(p0, p1, t / t1), a2 = mix(p1, p2, (t - t1) / (t2 - t1)), a3 = mix(p2, p3, (t - t2) / (t3 - t2));
  const b1 = mix(a1, a2, t / t2), b2 = mix(a2, a3, (t - t1) / (t3 - t1));
  return mix(b1, b2, (t - t1) / (t2 - t1));
}

/** `s` is measured on the ground plane, as a rider's distance on a map. */
export function createRoad(points: readonly Vec3[], step = 1): RoadPath {
  const all = [reflect(points[0], points[1]), ...points, reflect(points[points.length - 1], points[points.length - 2])];
  const samples: RoadPath["samples"] = [{ pos: points[0], s: 0 }];
  for (let i = 1; i < all.length - 2; i++) {
    const n = Math.max(1, Math.ceil(dist(all[i], all[i + 1]) / step));
    for (let k = 1; k <= n; k++) {
      const pos = curvePoint(all[i - 1], all[i], all[i + 1], all[i + 2], k / n);
      const last = samples[samples.length - 1];
      samples.push({ pos, s: last.s + flat(last.pos, pos) });
    }
  }
  return { samples, length: samples[samples.length - 1].s };
}

export function nearestOnRoad(road: RoadPath, x: number, z: number): RoadHit {
  let best = Infinity, index = 0, along = 0;
  for (let i = 0; i < road.samples.length - 1; i++) {
    const a = road.samples[i].pos, b = road.samples[i + 1].pos;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2;
    if (d < best) {
      best = d;
      index = i;
      along = t;
    }
  }
  const a = road.samples[index], b = road.samples[index + 1];
  const run = b.s - a.s;
  const tan = { x: (b.pos.x - a.pos.x) / run, z: (b.pos.z - a.pos.z) / run };
  const pos = mix(a.pos, b.pos, along);
  const side = (x - pos.x) * tan.z - (z - pos.z) * tan.x;
  return { s: a.s + run * along, pos, tan, lateral: Math.sign(side) * Math.sqrt(best), grade: (b.pos.y - a.pos.y) / run };
}
