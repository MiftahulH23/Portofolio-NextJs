import type { Project } from "@/content/types";
import type { Layout } from "../layout";
import { type LanternRing, type Line, projectMachines } from "../machines";
import type { AreaKey } from "../net";
import type { Vec3 } from "../road";
import { type Referee, stateOf } from "./game";
import { groundOf } from "./trail";

/** Height of the lantern tower's foot, below its first storey. */
export const TOWER_FOOT = 3.3;
export interface Playable { rings: readonly LanternRing[]; line: Line; projects: readonly Project[] }

/** Where the sorting game stands: in front of the project it is about, or of the first one. */
export function sortingSpot(projects: readonly Project[]) {
  const all = projectMachines(projects), m = all.find((p) => p.kind === "sorter") ?? all[0];
  return m ? { x: m.x + Math.sin(m.turn) * 5, z: m.z + Math.cos(m.turn) * 5, turn: m.turn } : { x: 0, z: 0, turn: 0 };
}

/** For games played with the bell alone: where to stand to see the machine well, and what to look at. `upright` is a narrow screen. */
export function playView(layout: Layout, { rings, line, projects }: Playable, ref: Referee, upright: boolean): { eye: Vec3; look: Vec3 } | null {
  const place = (area: AreaKey, focus: Vec3, back: number, up: number, turn = 0) => {
    const g = groundOf(layout, area), fx = Math.sin(g.turn), fz = Math.cos(g.turn);
    const world = ({ x, y, z }: Vec3): Vec3 => ({ x: g.x + fz * x + fx * z, y: g.y + y, z: g.z - fx * x + fz * z });
    return { eye: world({ x: focus.x + Math.sin(turn) * back, y: focus.y + up, z: focus.z + Math.cos(turn) * back }), look: world(focus) };
  };
  const light = stateOf(ref, "lanterns"), box = stateOf(ref, "assembly");
  if (light) return place("skills", { x: 0, y: TOWER_FOOT + rings[Math.min(light.done, rings.length - 1)].y, z: 0 }, upright ? 14 : 11, 0.8);
  if (box) return place("experience", { x: line.stations[box.done % line.stations.length].x * (upright ? 1 : 0.55), y: 2.9, z: 0 }, upright ? 12 : 13, 2.6);
  if (stateOf(ref, "sorting")) {
    const { x, z, turn } = sortingSpot(projects);
    return place("projects", { x, y: 3, z }, upright ? 9 : 8, 1, turn);
  }
  return null;
}
