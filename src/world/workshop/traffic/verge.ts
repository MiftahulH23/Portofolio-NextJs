import type { Circle } from "../../geometry";
import { shoreDistance } from "../island";
import type { Layout } from "../layout";
import type { RoadNet } from "../net";
import { GATE_POSTS } from "../ride";
import { pointAt } from "../road";

/** The spot `side` metres to the left of the loop's middle. */
export function off(net: RoadNet, s: number, side: number) {
  const { pos, tan } = pointAt(net.loop, s), l = Math.hypot(tan.x, tan.z);
  return { x: pos.x + (tan.z / l) * side, y: pos.y, z: pos.z - (tan.x / l) * side };
}

/** For each metre of the loop, whether something `r` wide to each side has room `side` metres to the left. */
export function roomBeside(net: RoadNet, { obstacles }: Pick<Layout, "obstacles">, side: number, r: number): boolean[] {
  const solid: readonly Circle[] = [...obstacles.circles, ...GATE_POSTS];
  return Array.from({ length: Math.floor(net.loop.length) }, (_, s) => {
    const { x, z } = off(net, s, side);
    return Math.abs(net.nearestOn("bridge", x, z).lateral) > 6 + r && shoreDistance(x, z) > 4 && solid.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r);
  });
}
