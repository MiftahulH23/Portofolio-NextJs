import { BIKE, type BikeInput } from "../../bike";
import type { Best } from "./best";
import { COURSE, crosses } from "./course";
import { type Legs, rest, stepLegs } from "./energy";
import { record, type Trail } from "./ghost";

export type Medal = "gold" | "silver" | "bronze";
export interface Countdown { phase: "countdown"; left: number }
export interface Running extends Legs {
  phase: "running"; seconds: number;
  /** The gate to ride through now. */
  next: number;
  splits: readonly number[];
  /** Seconds behind the record at the last gate; negative is ahead. */
  gap: number | null;
  trail: Trail;
  at: { x: number; z: number } | null;
}
export interface Over { phase: "over"; seconds: number; medal: Medal | null; record: boolean; gap: number | null; /** 1 is first. */ place: number; left: number }
export type Race = Countdown | Running | Over;
export interface Tick { x: number; y: number; z: number; heading: number; air: number; sprinting: boolean; /** How many rivals are over the finish already. */ ahead: number }

export const COUNTDOWN = 3, RESULT_SECONDS = 20;
const MEDALS: readonly Medal[] = ["gold", "silver", "bronze"];
/** For the first three over the finish. */
export const medalOf = (place: number): Medal | null => MEDALS[place - 1] ?? null;

const HANDS_OFF: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };
/** What the rider may do right now. */
export function allowed(race: Race | null, input: BikeInput): BikeInput {
  if (race?.phase === "countdown") return HANDS_OFF;
  return race?.phase === "running" && race.spent && input.boost ? { ...input, boost: false } : input;
}

export const startRace = (): Race => ({ phase: "countdown", left: COUNTDOWN });
const GO: Running = { phase: "running", seconds: 0, next: 0, splits: [], gap: null, ...rest, trail: [], at: null };

export function stepRace(race: Race | null, tick: Tick, rawDt: number, best: Best): Race | null {
  const dt = Math.min(Math.max(rawDt, 0), BIKE.maxDt);
  if (!race) return null;
  if (race.phase !== "running") {
    const left = race.left - dt;
    return left > 0 ? { ...race, left } : race.phase === "countdown" ? GO : null;
  }
  const seconds = race.seconds + dt, trail = record(race.trail, race.seconds, tick), at = { x: tick.x, z: tick.z };
  const on: Running = { ...race, ...stepLegs(race, tick, dt), seconds, trail, at };
  if (!race.at || !crosses(COURSE[race.next], race.at, tick)) return on;
  const old = best.load(), splits = [...race.splits, seconds], gap = old ? seconds - old.splits[race.next] : null;
  if (splits.length < COURSE.length) return { ...on, splits, gap, next: race.next + 1 };
  const won = !old || seconds < old.seconds;
  if (won) best.save({ seconds, splits, trail });
  const place = tick.ahead + 1;
  return { phase: "over", seconds, place, medal: medalOf(place), record: won, gap, left: RESULT_SECONDS };
}
