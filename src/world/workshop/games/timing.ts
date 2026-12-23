import type { Experience, SkillGroup } from "@/content/types";
import { type Line, assemblyLine, lanternTower } from "../machines";
import type { AssemblyState, Game, GameKey, Progress, States } from "./game";

interface Spot { x: number; z: number }
export const REACH = 60;
/** After a miss the bell does nothing for a moment, so ringing all the time doesn't pay; after a hit, a stray second ring is forgiven. */
const AFTER_MISS = 0.8, AFTER_HIT = 0.5;
/** Name plates per second, and how close to the gold one still counts, in plates. */
const LIGHT_SPEED = 2.2, LIGHT_NEAR = 0.45;
/** Metres per second, and how far from the press still counts. */
export const BOX_SPEED = 3, BOX_NEAR = 0.7;
const BOXES = 2;
export const WASTE_KINDS = 3, BIN_SECONDS = 0.95, FALL_SECONDS = 0.9;
/** What falls out of the sorter, one after the other. */
export const WASTE = [1, 0, 2, 1, 2, 0];

/** Counts a press as good or bad, unless it comes too soon after the last. */
function judge<S extends Progress & { wait: number }>(state: S, dt: number, pressed: boolean, good: boolean, afterHit = AFTER_HIT): S {
  const wait = Math.max(0, state.wait - dt);
  if (!pressed || wait > 0) return { ...state, wait };
  return good ? { ...state, done: state.done + 1, wait: afterHit } : { ...state, missed: state.missed + 1, wait: AFTER_MISS };
}

const nearGold = (at: number, plates: number) => Math.min(at, plates - at) <= LIGHT_NEAR;

export function lanternGame(home: Spot, groups: readonly SkillGroup[]): Game<"lanterns"> {
  const plates = lanternTower(groups).rings.map((r) => r.plates.length);
  return {
    key: "lanterns", total: plates.length, home, reach: REACH,
    start: () => ({ done: 0, missed: 0, at: Math.min(1, plates[0] / 2), wait: 0.4 }),
    step(s, { dt, pressed }) {
      const n = plates[s.done], at = (s.at + LIGHT_SPEED * dt) % n, next = judge({ ...s, at }, dt, pressed, nearGold(at, n));
      // The next storey's light sets out just past its own gold plate.
      return next.done > s.done ? { ...next, at: Math.min(1, (plates[next.done] ?? 1) / 2) } : next;
    },
  };
}

/** The station whose press is next, and where the box is, in metres from the middle of the belt. */
export const boxPlace = (line: Line, s: AssemblyState) => ({ x: (s.box - 0.5) * line.length, station: s.done % line.stations.length });

export function assemblyGame(home: Spot, jobs: readonly Experience[]): Game<"assembly"> {
  const line = assemblyLine(jobs);
  return {
    key: "assembly", total: line.stations.length * BOXES, home, reach: REACH,
    start: () => ({ done: 0, missed: 0, box: 0, wait: 0.4 }),
    step(s, { dt, pressed }) {
      const rolled = { ...s, box: s.box + (BOX_SPEED * dt) / line.length };
      // A box that rolls off comes round again with what it already has.
      if (rolled.box >= 1) rolled.box = 0;
      const { x, station } = boxPlace(line, rolled);
      return judge(rolled, dt, pressed, Math.abs(x - line.stations[station].x) <= BOX_NEAR);
    },
  };
}

export function sortingGame(home: Spot): Game<"sorting"> {
  return {
    key: "sorting", total: WASTE.length, home, reach: REACH,
    start: () => ({ done: 0, missed: 0, kind: WASTE[0], bin: 2, clock: 0, wait: 0.4 }),
    step(s, { dt, pressed }) {
      // While something falls, the bins stand still.
      if (s.wait > 0 && s.done > 0 && s.kind === -1) {
        const wait = s.wait - dt;
        return wait > 0 ? { ...s, wait } : { ...s, wait: 0, clock: 0, kind: WASTE[s.done] };
      }
      const turned = s.clock + dt >= BIN_SECONDS, now = { ...s, clock: turned ? 0 : s.clock + dt, bin: turned ? (s.bin + 1) % WASTE_KINDS : s.bin };
      const next = judge(now, dt, pressed, now.bin === now.kind, FALL_SECONDS);
      return next.done > s.done ? { ...next, kind: -1 } : next;
    },
  };
}

/** Whether a press right now would count: used to light the machine up, and to test the games. */
export function onTime<K extends GameKey>(game: Game<K>, state: States[K]): boolean {
  if ((state as Progress & { wait?: number }).wait) return false;
  return game.step(state, { x: game.home.x, z: game.home.z, v: 0, dt: 0, pressed: true }).done > state.done;
}

