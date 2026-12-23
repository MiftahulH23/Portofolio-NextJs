import { BIKE } from "../../bike";
import type { Records } from "./records";

export type GameKey = "lanterns" | "assembly" | "sorting" | "drawing" | "letters" | "race";
/** What every game keeps: how far the player has got, and how many tries went wrong. */
export interface Progress { done: number; missed: number }
/** A light runs round the name plates of one storey: `at` in plates, counted from the gold one. */
export interface LanternState extends Progress { at: number; wait: number }
/** `box` is how far the box has rolled along the belt, 0 to 1. */
export interface AssemblyState extends Progress { box: number; wait: number }
/** `kind` is the waste that falls, `bin` the bin under it; `clock` runs until the next bin comes round. */
export interface SortingState extends Progress { kind: number; bin: number; clock: number; wait: number }
export interface TrailState extends Progress { x: number; z: number }
export interface LetterState extends Progress { x: number; z: number; carrying: number | null; taken: readonly number[] }
export interface States { lanterns: LanternState; assembly: AssemblyState; sorting: SortingState; drawing: TrailState; letters: LetterState; race: TrailState }

export interface Tick { x: number; z: number; v: number; pressed: boolean; dt: number }
export interface Game<K extends GameKey = GameKey> {
  key: K;
  total: number;
  /** What there is to ride past, in order, in the games that have it. */
  stops?: readonly { x: number; z: number; r: number }[];
  /** Riding further than `reach` from here ends the game. */
  home: { x: number; z: number };
  reach: number;
  start(at: { x: number; z: number }): States[K];
  step(state: States[K], tick: Tick): States[K];
}
export interface Play { game: Game; state: States[GameKey]; seconds: number; hit: number; miss: number }
export interface Result { key: GameKey; seconds: number; best: number; record: boolean; left: number }
export interface Referee { play: Play | null; result: Result | null }

export const RESULT_SECONDS = 6;
/** How long a machine glints after a good or a bad try. */
const GLINT_SECONDS = 0.6;

export const createReferee = (): Referee => ({ play: null, result: null });

export const begin = (_: Referee, game: Game, at = game.home): Referee => ({ play: { game, state: game.start(at), seconds: 0, hit: 0, miss: 0 }, result: null });

export const stop = (ref: Referee): Referee => (ref.play ? { play: null, result: null } : ref);

export function advanceGame(ref: Referee, tick: Tick, records: Records): Referee {
  const dt = Math.min(Math.max(tick.dt, 0), BIKE.maxDt), { play, result } = ref;
  if (!play) {
    if (!result) return ref;
    const left = result.left - dt;
    return { play: null, result: left > 0 ? { ...result, left } : null };
  }
  const { game } = play;
  if (Math.hypot(tick.x - game.home.x, tick.z - game.home.z) > game.reach) return createReferee();
  const state = game.step(play.state as never, { ...tick, dt }), seconds = play.seconds + dt;
  if (state.done >= game.total) {
    const record = records.save(game.key, seconds);
    return { play: null, result: { key: game.key, seconds, best: records.best(game.key) ?? seconds, record, left: RESULT_SECONDS } };
  }
  const glint = (now: number, again: boolean) => (again ? 1 : Math.max(0, now - dt / GLINT_SECONDS));
  return { play: { game, state, seconds, hit: glint(play.hit, state.done > play.state.done), miss: glint(play.miss, state.missed > play.state.missed) }, result: null };
}

/** The state of this game while it is being played. */
export const stateOf = <K extends GameKey>({ play }: Referee, key: K): States[K] | null => (play?.game.key === key ? (play.state as States[K]) : null);
