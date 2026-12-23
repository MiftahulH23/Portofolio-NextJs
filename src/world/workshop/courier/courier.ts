import { BIKE, type BikeInput } from "../../bike";
import { type Legs, rest, stepLegs } from "../race/energy";
import { HAND_OVER, type Round } from "./addresses";
import type { Log } from "./log";

/** Seconds left that count as plenty. */
export const SPARE = 15;
const RESULT_SECONDS = 20, SETS_OFF = 0.5;

export interface Courier extends Round, Legs {
  /** While planning the clock stands still. */
  phase: "plan" | "running" | "over";
  /** Seconds left. */
  left: number;
  done: readonly boolean[];
  won: boolean; record: boolean;
  /** Seconds that the result stays. */
  shown: number;
}
export interface CourierTick { x: number; z: number; v: number; air: number; sprinting: boolean }

export const startCourier = (round: Round): Courier => ({ ...round, ...rest, phase: "plan", left: round.limit, done: round.stops.map(() => false), won: false, record: false, shown: RESULT_SECONDS });

export const delivering = (c: Courier | null) => c !== null && c.phase !== "over";
/** Spent legs cannot sprint. */
export const tired = (c: Courier | null, input: BikeInput): BikeInput => (delivering(c) && c!.spent && input.boost ? { ...input, boost: false } : input);

export function stepCourier(c: Courier | null, tick: CourierTick, rawDt: number, log: Log): Courier | null {
  const dt = Math.min(Math.max(rawDt, 0), BIKE.maxDt);
  if (!c) return null;
  if (c.phase === "over") return c.shown > dt ? { ...c, shown: c.shown - dt } : null;
  if (c.phase === "plan" && Math.abs(tick.v) < SETS_OFF) return c;
  const near = (i: number) => Math.hypot(c.stops[i].x - tick.x, c.stops[i].z - tick.z) < HAND_OVER;
  const done = c.done.some((d, i) => !d && near(i)) ? c.done.map((d, i) => d || near(i)) : c.done;
  const left = Math.max(0, c.left - dt), next: Courier = { ...c, ...stepLegs(c, tick, dt), phase: "running", left, done };
  if (done.every(Boolean)) return { ...next, phase: "over", won: true, record: log.won(left) };
  return left > 0 ? next : { ...next, phase: "over" };
}
