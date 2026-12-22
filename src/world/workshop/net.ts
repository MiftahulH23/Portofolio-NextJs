import type { GateKey } from "../gates";
import { createRoad, hitAt, nearestOnRoad, pointAt, project, type RoadHit, type RoadPath, type Vec3 } from "./road";

export type RoadId = "loop" | "bridge";
export interface NetHit extends RoadHit { road: RoadId }
export interface RoadNet {
  loop: RoadPath;
  bridge: RoadPath;
  nearest(x: number, z: number): NetHit;
  nearestOn(id: RoadId, x: number, z: number): RoadHit;
}

const points = (rows: [number, number, number][]): Vec3[] => rows.map(([x, y, z]) => ({ x, y, z }));

/** One lap around the lake: flat in the south, up to 14 at the lookout in the north. +X is west on the map. */
export const LOOP_POINTS: readonly Vec3[] = points([
  [112, 0, -78], [112, 0, -46], [120, 1, -12], [118, 1.2, 14], [106, 3.6, 46], [113, 6.2, 76], [92, 9.4, 104], [54, 12, 108],
  [16, 14, 124], [-24, 13, 122], [-54, 10, 98], [-88, 7, 96], [-118, 3.6, 66], [-112, 1.4, 30], [-122, 1, 4], [-120, 1, -22],
  [-108, 1, -54], [-114, 1, -86], [-88, 1, -112], [-50, 1, -104], [-12, 1, -122], [28, 0.6, -108], [62, 0.2, -122], [98, 0, -108],
]);
export const BRIDGE_POINTS: readonly Vec3[] = points([
  [120.45, 1.17, 0], [98, 1.2, -4], [62, 3, -22], [24, 4, -40], [-24, 4, -40], [-62, 3, -24], [-98, 1.1, -9], [-122.6, 0.98, -8],
]);

const LOOP = createRoad(LOOP_POINTS, { closed: true });
const onLoop = (x: number, z: number) => nearestOnRoad(LOOP, x, z).pos;

export type AreaKey = GateKey;
export const AREAS: readonly { key: AreaKey; index: number; x: number; z: number }[] = (
  [["profile", 112, -52], ["skills", 110, 60], ["experience", 16, 124], ["projects", -103, 82], ["education", 8, -115], ["contact", -110, -66]] as const
).map(([key, x, z], index) => {
  const p = onLoop(x, z);
  return { key, index, x: p.x, z: p.z };
});

/** A spot `side` units to the left of a road, turned to face it. */
export function beside(net: RoadNet, id: RoadId, s: number, side: number) {
  const { pos, tan } = pointAt(net[id], s);
  return { x: pos.x + tan.z * side, z: pos.z - tan.x * side, turn: Math.atan2(-tan.z * Math.sign(side), tan.x * Math.sign(side)) };
}

const CHUNK = 12;

/** Groups the road's pieces into short runs with a circle around each, so a search skips the runs that are too far off. */
function searcher(road: RoadPath) {
  const chunks: { from: number; to: number; x: number; z: number; r: number }[] = [];
  for (let from = 0; from < road.samples.length - 1; from += CHUNK) {
    const to = Math.min(from + CHUNK, road.samples.length - 1), run = road.samples.slice(from, to + 1).map((p) => p.pos);
    const x = (run[0].x + run[run.length - 1].x) / 2, z = (run[0].z + run[run.length - 1].z) / 2;
    chunks.push({ from, to, x, z, r: Math.max(...run.map((p) => Math.hypot(p.x - x, p.z - z))) });
  }
  const gaps = new Float64Array(chunks.length);
  return (x: number, z: number) => {
    let first = 0;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i], dx = c.x - x, dz = c.z - z;
      gaps[i] = Math.sqrt(dx * dx + dz * dz) - c.r;
      if (gaps[i] < gaps[first]) first = i;
    }
    let best = Infinity, index = 0, along = 0;
    const scan = (i: number) => {
      for (let k = chunks[i].from; k < chunks[i].to; k++) {
        const { d2, t } = project(road, k, x, z);
        if (d2 < best) [best, index, along] = [d2, k, t];
      }
    };
    scan(first);
    for (let i = 0; i < chunks.length; i++) if (i !== first && (gaps[i] <= 0 || gaps[i] * gaps[i] < best)) scan(i);
    return hitAt(road, index, along, x, z);
  };
}

export function createNet(): RoadNet {
  const ends = BRIDGE_POINTS.map((p, i) => (i === 0 || i === BRIDGE_POINTS.length - 1 ? onLoop(p.x, p.z) : p));
  const bridge = createRoad(ends);
  const find = { loop: searcher(LOOP), bridge: searcher(bridge) };
  return {
    loop: LOOP,
    bridge,
    nearestOn: (id, x, z) => find[id](x, z),
    nearest(x, z) {
      const a = find.loop(x, z), b = find.bridge(x, z);
      return Math.abs(a.lateral) <= Math.abs(b.lateral) ? { ...a, road: "loop" } : { ...b, road: "bridge" };
    },
  };
}
