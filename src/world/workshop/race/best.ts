import { COURSE } from "./course";
import type { LevelKey } from "./rivals";
import type { Trail } from "./ghost";

/** The number goes up when the course changes, as an old ghost would ride a different way. */
const KEY = "bengkel:balap-1:";
type Shelf = Pick<Storage, "getItem" | "setItem">;

export interface Run { seconds: number; /** The time at each gate. */ splits: readonly number[]; trail: Trail }
export interface Best { load(): Run | null; save(run: Run): void }

const numbers = (v: unknown, length?: number): v is number[] => Array.isArray(v) && (length === undefined || v.length === length) && v.every(Number.isFinite);
function valid(v: unknown): v is Run {
  if (!v || typeof v !== "object") return false;
  const { seconds, splits, trail } = v as Record<string, unknown>;
  return typeof seconds === "number" && seconds > 0 && numbers(splits, COURSE.length) && Array.isArray(trail) && trail.every((p) => numbers(p, 4));
}

/** The fastest race of a level on this device, or just of this visit where nothing can be stored. */
export function createBest(storage: (() => Shelf) | null, level: LevelKey = "easy"): Best {
  let run: Run | null = null;
  try {
    const found: unknown = JSON.parse(storage?.().getItem(KEY + level) ?? "null");
    if (valid(found)) run = found;
  } catch {
    // Starts without a record.
  }
  return {
    load: () => run,
    save(next) {
      run = next;
      try {
        storage?.().setItem(KEY + level, JSON.stringify(next));
      } catch {
        // Kept for this visit.
      }
    },
  };
}
