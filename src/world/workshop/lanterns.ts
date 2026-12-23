import type { Deliveries } from "./courier/log";
import type { FlowLevel } from "./flow/flow";
import type { LevelKey } from "./race/rivals";

/** What lights each of the six lanterns on the lake: a win in each level, the post in time and with time to spare, and the whole puzzle. */
export const LANTERNS = ["easy", "medium", "hard", "post", "spare", "flow"] as const;
export type Lantern = (typeof LANTERNS)[number];
export const FETE_SECONDS = 8, NOTICE_SECONDS = 6;

export function lanternsLit({ places, post, solved }: { places: Partial<Record<LevelKey, number>>; post: Deliveries; solved: readonly FlowLevel[] }): boolean[] {
  return [places.easy === 1, places.medium === 1, places.hard === 1, post.best !== null, post.spare, solved.length === 3];
}

/** The middle of the bridge, with the pavilion right across the water. */
const VIEW = { x: 0, z: -41, r: 24 };
export const atLake = (x: number, z: number) => Math.hypot(x - VIEW.x, z - VIEW.z) < VIEW.r;
