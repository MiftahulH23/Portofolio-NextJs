import type { Experience, PortfolioContent, Project, SkillGroup } from "@/content/types";
import type { Circle } from "../geometry";
import type { AreaKey } from "./net";

/** Sizes the tower's 3D model is drawn to: a storey's height, its width, where its ring hangs, and the ring's radius. */
/** Height of the lantern tower's foot, below its first storey. */
export const TOWER_FOOT = 3.3;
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

/** Sizes a station of the assembly line is drawn to. */
export const STATION = { width: 5.6, depth: 4.4 };
export interface Station { title: string; org: string; years: string; x: number }
export interface Line { length: number; scale: number; stations: Station[] }

/** One station per job along a roller belt, from the oldest job to the latest. */
export function assemblyLine(experience: readonly Experience[]): Line {
  const jobs = [...experience].reverse(), apart = Math.min(7, 21.6 / jobs.length), scale = Math.min(1, (apart - 0.3) / STATION.width);
  return {
    length: apart * jobs.length + 1, scale,
    stations: jobs.map((j, i) => ({ title: j.position, org: j.company, years: j.duration, x: (i - (jobs.length - 1) / 2) * apart })),
  };
}

/** A box on the belt, from one end (0) to the other (1), and the tiers it has been given by then. */
export function boxAt({ length, stations }: Line, progress: number): { x: number; tiers: number } {
  const x = (progress - 0.5) * length;
  return { x, tiers: stations.filter((s) => s.x <= x).length };
}

export type MachineKind = "awards" | "sorter" | "shelves" | "tea";
/** What each project is about, as a machine: student awards, waste sorting, a stockroom, iced tea. */
const KINDS: Readonly<Record<string, MachineKind>> = { sipresma: "awards", lps: "sorter", "indogrosir-scm": "shelves", "esteh-scm": "tea" };
/** Radius of the round step each project machine stands on. */
export const BOOTH = 2.5;
export interface ProjectMachine { slug: string; title: string; kind: MachineKind; x: number; z: number; turn: number }

/** Machines on a shallow bow that opens toward the road, in the order of the projects. */
export function projectMachines(projects: readonly Project[]): ProjectMachine[] {
  const bow = 9, step = 2 * Math.asin((BOOTH + 0.2) / bow);
  return projects.map(({ slug, title }, i) => {
    const a = (i - (projects.length - 1) / 2) * step;
    return { slug, title, kind: KINDS[slug] ?? "shelves", x: bow * Math.sin(a), z: 3 - bow * Math.cos(a), turn: -a * 0.55 };
  });
}

export type MachineContent = Pick<PortfolioContent, "skills" | "experience" | "projects" | "education">;

/** Circles in a row, close enough together that nothing slips between them. */
const wall = (length: number, r: number): Circle[] => {
  const n = Math.max(2, Math.ceil(length / r));
  return Array.from({ length: n }, (_, i) => ({ x: (i / (n - 1) - 0.5) * (length - r), z: 0, r }));
};

/** What stops the bike at each machine, measured from the middle of its ground. */
export const machineSolids = (content: MachineContent): Partial<Record<AreaKey, Circle[]>> => ({
  skills: [{ x: 0, z: 0, r: 4.4 }],
  projects: projectMachines(content.projects).map(({ x, z }) => ({ x, z, r: BOOTH + 0.1 })),
  experience: wall(assemblyLine(content.experience).length, 2.3),
  education: wall(10, 2.6),
  contact: [{ x: 0, z: 0, r: 3.75 }],
});
