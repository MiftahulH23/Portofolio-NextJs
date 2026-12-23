import type { Layout } from "../layout";
import { AREAS, type AreaKey } from "../net";
import { type Game, type Referee, stateOf } from "./game";
import { REACH } from "./timing";
export { REACH };

export interface Stop { x: number; z: number; r: number }
/** How near a rider has to pass a letter box, and the post tower's middle. */
export const PICK_UP = 6.5, HAND_IN = 8;
/** Further than this in one step is not riding but being put somewhere else. */
const JUMP = 5;

/** The machine's ground in this area. */
export const groundOf = ({ reserved }: Layout, area: AreaKey) => reserved[AREAS.findIndex((a) => a.key === area) - 1];

interface Spot { x: number; z: number }
/** Whether the way from `a` to `b` passes the stop. */
function passes(a: Spot, b: Spot, stop: Stop) {
  const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
  const t = d2 === 0 || d2 > JUMP * JUMP ? 1 : Math.min(1, Math.max(0, ((stop.x - a.x) * dx + (stop.z - a.z) * dz) / d2));
  return Math.hypot(a.x + dx * t - stop.x, a.z + dz * t - stop.z) <= stop.r;
}

/** Ride past every stop, one after the other. */
export function trailGame<K extends "drawing" | "race">(key: K, stops: readonly Stop[], home: Spot, reach: number): Game<K> {
  return {
    key, total: stops.length, stops, home, reach,
    start: ({ x, z }) => ({ done: 0, missed: 0, x, z }),
    step: (s, { x, z }) => ({ ...s, x, z, done: s.done + (s.done < stops.length && passes(s, { x, z }, stops[s.done]) ? 1 : 0) }),
  } as Game<K>;
}

const DOTS = 8, DOT = 1.8, CLEAR = 1.3;
const drawings = new WeakMap<Layout, Stop[]>();
/** Dots round the drafting table, each moved to the nearest open spot. */
export function drawingStops(layout: Layout): Stop[] {
  const known = drawings.get(layout);
  if (known) return known;
  const g = groundOf(layout, "education"), fx = Math.sin(g.turn), fz = Math.cos(g.turn);
  const near = layout.obstacles.circles.filter((c) => Math.hypot(c.x - g.x, c.z - g.z) < g.r + 8);
  const stops = Array.from({ length: DOTS }, (_, i): Stop => {
    const a = (i / DOTS) * Math.PI * 2;
    for (let d = 0; d <= 4; d += 0.25) for (let k = 0; k < (d ? 12 : 1); k++) {
      const left = Math.sin(a) * 11 + d * Math.cos((k * Math.PI) / 6), ahead = Math.cos(a) * 8 + d * Math.sin((k * Math.PI) / 6);
      const x = g.x + fz * left + fx * ahead, z = g.z - fx * left + fz * ahead;
      if (Math.hypot(left, ahead) < g.r - 1 && near.every((c) => Math.hypot(c.x - x, c.z - z) - c.r > CLEAR)) return { x, z, r: DOT };
    }
    throw new Error(`no room for dot ${i + 1}`);
  });
  drawings.set(layout, stops);
  return stops;
}

/** Fetch the letters one by one, in any order, and bring each to the tower. */
export function letterGame(layout: Layout): Game<"letters"> {
  const { x: hx, z: hz } = groundOf(layout, "contact"), tower = { x: hx, z: hz, r: HAND_IN };
  const boxes = layout.letterBoxes.map(({ x, z }) => ({ x, z, r: PICK_UP }));
  return {
    key: "letters", total: boxes.length, home: tower, reach: REACH + 20,
    start: ({ x, z }) => ({ done: 0, missed: 0, x, z, carrying: null, taken: [] }),
    step(s, { x, z }) {
      const now = { ...s, x, z };
      if (s.carrying !== null) return passes(s, now, tower) ? { ...now, carrying: null, done: s.done + 1 } : now;
      const found = boxes.findIndex((b, i) => !s.taken.includes(i) && passes(s, now, b));
      return found < 0 ? now : { ...now, carrying: found, taken: [...s.taken, found] };
    },
  };
}

/** Where the rider has to go next, in the games that are about riding. */
export function aimOf(layout: Layout, ref: Referee, from: Spot): Spot | null {
  const game = ref.play?.game, letters = stateOf(ref, "letters");
  if (letters) {
    if (letters.carrying !== null) return groundOf(layout, "contact");
    const full = layout.letterBoxes.filter((_, i) => !letters.taken.includes(i)), away = (b: Spot) => Math.hypot(b.x - from.x, b.z - from.z);
    return full.reduce<Spot | null>((best, b) => (best && away(best) <= away(b) ? best : b), null);
  }
  return game?.stops?.[ref.play!.state.done] ?? null;
}
