import { BufferGeometry, Float32BufferAttribute } from "three";
import type { RoadPath } from "@/world/workshop/road";

export const TEXTURE_LENGTH = 12;
type Section = [side: number, up: number][];

/**
 * Sweeps a cross-section, given as [sideways, up] points from left to right, along the road.
 * `keep` may leave out stretches, by where the middle of the section passes.
 */
export function ribbon(road: RoadPath, section: Section, keep: (x: number, z: number) => boolean = () => true): BufferGeometry {
  const { samples, closed } = road, n = section.length, last = samples.length - 1;
  const mid = (section[0][0] + section[n - 1][0]) / 2;
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  let kept = false;
  samples.forEach(({ pos, s }, i) => {
    const a = samples[i > 0 ? i - 1 : closed ? last - 1 : 0], b = samples[i < last ? i + 1 : closed ? 1 : last];
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, run = Math.hypot(dx, dz), tx = dx / run, tz = dz / run;
    section.forEach(([side, up], k) => {
      position.push(pos.x + tz * side, pos.y + up, pos.z - tx * side);
      uv.push(k / (n - 1), s / TEXTURE_LENGTH);
    });
    const now = keep(pos.x + tz * mid, pos.z - tx * mid);
    if (i > 0 && now && kept) {
      for (let k = 1; k < n; k++) {
        const at = i * n + k;
        index.push(at - n - 1, at - n, at - 1, at - n, at, at - 1);
      }
    }
    kept = now;
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
