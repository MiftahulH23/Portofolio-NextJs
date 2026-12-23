import { SPARE } from "./courier";

const KEY = "bengkel:kurir";
type Shelf = Pick<Storage, "getItem" | "setItem">;
/** The most seconds left after a delivery in time, and whether it was ever with plenty to spare. */
export interface Deliveries { best: number | null; spare: boolean }
export interface Log { get(): Deliveries; /** Tells whether this is the most time left so far. */ won(left: number): boolean }

const read = (left: unknown): Deliveries => (typeof left === "number" && Number.isFinite(left) && left >= 0 ? { best: left, spare: left >= SPARE } : { best: null, spare: false });

export function createLog(storage: (() => Shelf) | null): Log {
  let now = read(null);
  try {
    now = read((JSON.parse(storage?.().getItem(KEY) ?? "null") as { best?: unknown } | null)?.best);
  } catch {
    // Starts empty.
  }
  return {
    get: () => now,
    won(left) {
      if (now.best !== null && left <= now.best) return false;
      now = read(left);
      try {
        storage?.().setItem(KEY, JSON.stringify({ best: left }));
      } catch {
        // Kept for this visit.
      }
      return true;
    },
  };
}
