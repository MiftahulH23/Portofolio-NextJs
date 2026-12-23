import type { LookId, Villager } from "./villagers";

/** The residents with something to tell; what they say is in the content, under the same names. */
export const TALKERS = ["tea", "cleaner", "imam", "student", "banker", "paddy", "harvester", "guard", "police"] as const satisfies readonly LookId[];
export type TalkerId = (typeof TALKERS)[number];
/** A conversation under way: with whom, and which of their sentences. */
export interface Talk { who: TalkerId; line: number }

/** Near enough to be offered a talk; `leave` is where one under way ends. */
export const TALKS_WITHIN = 3;
export const within = { leave: 5 };
/** Faster than this the visitor is only passing. An offer is held on to by this much. */
const PASSING = 2, HOLDS = 0.6;

export const isTalker = (look: LookId): look is TalkerId => (TALKERS as readonly LookId[]).includes(look);

/** Who can be talked to from here; `now` is who it was a moment ago. */
export function talkerNear(villagers: readonly Pick<Villager, "look" | "x" | "z">[], at: { x: number; z: number }, speed: number, now: TalkerId | null): TalkerId | null {
  if (Math.abs(speed) > PASSING) return null;
  let best: TalkerId | null = null, least: number = TALKS_WITHIN;
  for (const { look, x, z } of villagers) {
    if (!isTalker(look)) continue;
    const d = Math.hypot(x - at.x, z - at.z) - (look === now ? HOLDS : 0);
    if (d < least) [best, least] = [look, d];
  }
  return best;
}
