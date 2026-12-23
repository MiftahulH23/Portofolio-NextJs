import { createWorldStore, type WorldStore } from "../store";
import { ROAD_WIDTH_HALF } from "./island";
import { AREAS, createNet, type AreaKey } from "./net";

export interface AreaLine { key: AreaKey; index: number; x: number; z: number; dx: number; dz: number }

const NET = createNet();
/** Where each area is entered: a line across the road, facing the way the road runs. */
export const AREA_LINES: readonly AreaLine[] = AREAS.map((a) => {
  const { tan } = NET.nearestOn("loop", a.x, a.z), l = Math.hypot(tan.x, tan.z);
  return { ...a, dx: tan.x / l, dz: tan.z / l };
});

const ENTER = { along: 1.6, across: ROAD_WIDTH_HALF + 0.5 }, LEAVE = { along: 2.6, across: ROAD_WIDTH_HALF + 1.5 };

/** Reports an area once when the rider crosses its line, and again only after they have clearly left it. */
export function createAreaTracker() {
  let inside: AreaKey | null = null;
  return {
    update(x: number, z: number): AreaKey | null {
      for (const a of AREA_LINES) {
        const rx = x - a.x, rz = z - a.z, along = Math.abs(rx * a.dx + rz * a.dz), across = Math.abs(rx * a.dz - rz * a.dx);
        if (inside === a.key) {
          if (along > LEAVE.along || across > LEAVE.across) inside = null;
        } else if (along < ENTER.along && across < ENTER.across) return (inside = a.key);
      }
      return null;
    },
  };
}

/** How awake each area's machine is: 0 at rest, 1 fully running. */
export type Life = Record<AreaKey, number>;
export const asleep = (): Life => ({ profile: 0, skills: 0, experience: 0, projects: 0, education: 0, contact: 0 });
const WAKE = 45, SLEEP = 60, RATE = 0.8;
/** Further off, a machine is too small to play. */
const PLAY_WITHIN = 34;

export function stepLife(life: Life, x: number, z: number, dt: number): Life {
  let next = life;
  for (const a of AREAS) {
    const d = Math.hypot(x - a.x, z - a.z), now = life[a.key];
    // Between the two distances a machine finishes what it was doing.
    const wanted = d < WAKE ? 1 : d > SLEEP ? 0 : Math.round(now);
    if (wanted === now) continue;
    if (next === life) next = { ...life };
    next[a.key] = wanted > now ? Math.min(1, now + RATE * dt) : Math.max(0, now - RATE * dt);
  }
  return next;
}

/** Machines that can be played with the bicycle bell, and put on a short show when a game is won. */
const PLAYABLE: ReadonlySet<AreaKey> = new Set<AreaKey>(["skills", "experience", "projects", "education", "contact"]);
export const SHOW_SECONDS = 7;

/** The area whose machine hears the bell from here. */
export function hears(x: number, z: number): AreaKey | null {
  let best: AreaKey | null = null, reach = PLAY_WITHIN;
  for (const a of AREAS) {
    const d = Math.hypot(x - a.x, z - a.z);
    if (PLAYABLE.has(a.key) && d < reach) [best, reach] = [a.key, d];
  }
  return best;
}

/** What is left of each machine's show: 1 as the bell rings, 0 when it is over. */
export function stepShow(show: Life, dt: number): Life {
  let next = show;
  for (const { key } of AREAS) {
    if (!show[key]) continue;
    if (next === show) next = { ...show };
    next[key] = Math.max(0, show[key] - dt / SHOW_SECONDS);
  }
  return next;
}

/** Visited areas and the open card; Kota Neon keeps its own. */
export const workshopStore: WorldStore = createWorldStore();
