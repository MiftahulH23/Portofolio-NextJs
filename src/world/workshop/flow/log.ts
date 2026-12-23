import type { FlowLevel } from "./flow";

const KEY = "bengkel:alur", ALL: readonly FlowLevel[] = [1, 2, 3];
type Shelf = Pick<Storage, "getItem" | "setItem">;
export interface FlowLog { /** The levels solved so far, in order. */ get(): readonly FlowLevel[]; solved(level: FlowLevel): void }

const read = (found: unknown) => ALL.filter((l) => Array.isArray(found) && found.includes(l));

export function createFlowLog(storage: (() => Shelf) | null): FlowLog {
  let now = read(null);
  try {
    now = read(JSON.parse(storage?.().getItem(KEY) ?? "null"));
  } catch {
    // Starts empty.
  }
  return {
    get: () => now,
    solved(level) {
      now = read([...now, level]);
      try {
        storage?.().setItem(KEY, JSON.stringify(now));
      } catch {
        // Kept for this visit.
      }
    },
  };
}
