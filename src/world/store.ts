import type { GateKey } from "./gates";

export type Tier = "high" | "low";
/** What the visitor has seen, the card that is open, and whether sound is off. */
export interface WorldState { visited: GateKey[]; card: GateKey | null; /** The visitor opened it on purpose, rather than by riding past. */ asked: boolean; muted: boolean }

const MUTE_KEY = "island:muted";
export const INITIAL_STATE: WorldState = { visited: [], card: null, asked: false, muted: false };

export function createWorldStore() {
  let memoryMuted: boolean | null = null;
  const readMuted = () => {
    try {
      return window.localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return memoryMuted ?? false;
    }
  };
  let state: WorldState = { ...INITIAL_STATE, muted: typeof window === "undefined" ? false : readMuted() };
  const listeners = new Set<() => void>();

  function set(patch: Partial<WorldState>) {
    const next = { ...state, ...patch };
    if ((Object.keys(patch) as (keyof WorldState)[]).every((k) => Object.is(state[k], next[k]))) return;
    state = next;
    listeners.forEach((l) => l());
  }

  return {
    getState: () => state,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    /** Opens the card on every pass, and counts the visit once. */
    enterGate: (key: GateKey) => set({ visited: state.visited.includes(key) ? state.visited : [...state.visited, key], card: key, asked: false }),
    openCard: (key: GateKey) => set({ card: key, asked: true }),
    closeCard: () => set({ card: null }),
    reset: () => set({ visited: [], card: null }),
    toggleMute() {
      const muted = !state.muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
      } catch {
        memoryMuted = muted;
      }
      set({ muted });
    },
  };
}

export const worldStore = createWorldStore();
