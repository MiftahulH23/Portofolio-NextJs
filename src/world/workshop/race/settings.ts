import type { LevelKey } from "./rivals";

const KEY = "bengkel:balap-pilihan";
export const LEVEL_KEYS: readonly LevelKey[] = ["easy", "medium", "hard"];
type Shelf = Pick<Storage, "getItem" | "setItem">;
export interface Choice { level: LevelKey; /** Ride against the own record as well. */ ghost: boolean; /** Best place in each level. */ places: Partial<Record<LevelKey, number>> }
export interface Settings { get(): Choice; set(change: Partial<Pick<Choice, "level" | "ghost">>): void; finished(level: LevelKey, place: number): void }

function read(found: unknown): Choice {
  const { level, ghost, places } = (found && typeof found === "object" ? found : {}) as Record<string, unknown>;
  const kept = (places && typeof places === "object" ? places : {}) as Record<string, unknown>;
  return {
    level: LEVEL_KEYS.find((k) => k === level) ?? "easy", ghost: typeof ghost === "boolean" ? ghost : true,
    places: Object.fromEntries(LEVEL_KEYS.filter((k) => [1, 2, 3, 4].includes(kept[k] as number)).map((k) => [k, kept[k]])),
  };
}

export function createSettings(storage: (() => Shelf) | null): Settings {
  let now = read(null);
  try {
    now = read(JSON.parse(storage?.().getItem(KEY) ?? "null"));
  } catch {
    // Starts with the defaults.
  }
  const keep = (next: Choice) => {
    now = next;
    try {
      storage?.().setItem(KEY, JSON.stringify(now));
    } catch {
      // Kept for this visit.
    }
  };
  return {
    get: () => now,
    set: (change) => keep({ ...now, ...change }),
    finished: (level, place) => keep({ ...now, places: { ...now.places, [level]: Math.min(place, now.places[level] ?? place) } }),
  };
}
