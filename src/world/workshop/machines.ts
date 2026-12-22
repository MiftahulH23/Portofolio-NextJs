import type { PortfolioContent, SkillGroup } from "@/content/types";
import type { Circle } from "../city";
import type { AreaKey } from "./net";

/** Sizes the tower's 3D model is drawn to: a storey's height, its width, where its ring hangs, and the ring's radius. */
export const TOWER = { storey: 3.4, across: 3.4, ringAt: 2.95, ring: 3 };
export const PLATE = { w: 1.7, h: 0.62 };

export interface NamePlate { label: string; title: boolean; angle: number }
export interface LanternRing { plates: NamePlate[]; radius: number; y: number; turn: 1 | -1; width: number }

/** One storey and one ring of hanging name plates per group of skills, with the group's own name among them. */
export function lanternTower(groups: readonly SkillGroup[]): { rings: LanternRing[]; height: number } {
  const rings = groups.map(({ group, items }, i): LanternRing => {
    const width = 1 - 0.3 * (i / Math.max(3, groups.length - 1)), labels = [group, ...items], step = (Math.PI * 2) / labels.length;
    // Wide enough for every plate to hang free of the next.
    const room = labels.length > 1 ? (PLATE.w + 0.2) / (2 * Math.sin(step / 2)) : 0;
    return {
      plates: labels.map((label, k) => ({ label, title: k === 0, angle: k * step })),
      radius: Math.max(TOWER.ring - 0.12 * Math.min(i, 5), (TOWER.across / 2) * width + 0.9, room), y: i * TOWER.storey + TOWER.ringAt, turn: i % 2 ? -1 : 1, width,
    };
  });
  return { rings, height: rings.length * TOWER.storey };
}

export type MachineContent = Pick<PortfolioContent, "skills" | "experience" | "projects" | "education">;

/** What stops the bike at each machine, measured from the middle of its ground. */
export const machineSolids = (content: MachineContent): Partial<Record<AreaKey, Circle[]>> => (void content, { skills: [{ x: 0, z: 0, r: 4.4 }] });
