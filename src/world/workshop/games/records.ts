import type { GameKey } from "./game";

const KEY = "bengkel:records";
type Shelf = Pick<Storage, "getItem" | "setItem">;
type Times = Partial<Record<GameKey, number>>;

export interface Records {
  best(key: GameKey): number | null;
  /** Keeps the time if it is the fastest, and tells whether it was. */
  save(key: GameKey, seconds: number): boolean;
}

const good = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** Personal bests on this device, or just for this visit where nothing can be stored. */
export function createRecords(storage: (() => Shelf) | null): Records {
  let memory: Times = {};
  const read = (): Times => {
    try {
      const found: unknown = JSON.parse(storage?.().getItem(KEY) ?? "{}");
      return found && typeof found === "object" ? { ...found, ...memory } : memory;
    } catch {
      return memory;
    }
  };
  const best = (key: GameKey) => {
    const time = read()[key];
    return good(time) ? time : null;
  };
  return {
    best,
    save(key, seconds) {
      const now = best(key);
      if (now !== null && now <= seconds) return false;
      memory = { ...read(), [key]: seconds };
      try {
        storage?.().setItem(KEY, JSON.stringify(memory));
      } catch {
        // Kept in memory.
      }
      return true;
    },
  };
}
