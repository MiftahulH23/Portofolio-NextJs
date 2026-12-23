import { smoothstep } from "./island";

/** From under the ankle to the ball of the foot and to the back of the heel. */
export const TOE = 0.2, HEEL = 0.092;

export interface Gait {
  /** How far ahead a foot is put down, and how far behind it leaves the ground. */
  reach: number;
  /** The part of a stride that a foot is on the ground. */
  duty: number;
  /** 0 walking, 1 running. */
  run: number;
}

const WALK = { speed: 2.2, reach: 0.52, duty: 0.58 }, RUN = { reach: 0.55, duty: 0.32 };
/** How big a stride is, next to one of a brisk walk. */
export const strideOf = ({ reach }: Gait) => Math.min(1, reach / WALK.reach);

export function gaitOf(v: number): Gait {
  const speed = Math.abs(v), run = smoothstep(2.4, 4.4, speed), slow = Math.sqrt(Math.min(1, speed / WALK.speed));
  return { reach: WALK.reach * slow + (RUN.reach - WALK.reach) * run, duty: WALK.duty + (RUN.duty - WALK.duty) * run, run };
}

/** Strides per second, so that a foot on the ground does not slide. */
export function strideRate(v: number) {
  if (v === 0) return 0;
  const { reach, duty } = gaitOf(v);
  return (v * duty) / (2 * reach);
}

const PUSH = 0.62, LAND = -0.26;
/** A foot leaves the ground further behind the hips than it lands ahead of them. */
const TRAILS = { walk: 0.04, run: 0.06 };
/** Where a foot is measured from under the hips, at `p` of its stride; it is put down at 0. `pitch` is toe down. */
export function footAt(p: number, gait: Gait) {
  const { reach, duty, run } = gait, big = strideOf(gait);
  let z: number, lift = 0, pitch: number;
  if (p < duty) {
    const t = p / duty;
    z = reach * (1 - 2 * t);
    pitch = big * (LAND * (1 - smoothstep(0, 0.22, t)) + PUSH * smoothstep(0.6, 1, t));
  } else {
    const t = (p - duty) / (1 - duty);
    // It goes on backwards for a moment, swings through, and is already coming back when it lands.
    const drift = ((-2 * reach * (1 - duty)) / duty) * (1 - 0.6 * run);
    z = reach * (2 * smoothstep(0, 1, t) - 1) + drift * (t * (1 - t) ** 2 - t * t * (1 - t));
    // Running, the heel comes up behind first.
    lift = Math.sin(Math.PI * t ** (1 - 0.28 * run)) ** 2 * (0.04 + 0.3 * run) * big;
    pitch = big * (PUSH * (1 + 0.5 * run * Math.sin(Math.PI * t)) * (1 - smoothstep(0, 0.75, t)) + LAND * smoothstep(0.5, 1, t));
  }
  // The foot turns about whichever end is on the ground.
  return { y: lift + (pitch > 0 ? TOE * Math.sin(pitch) : - HEEL * Math.sin(pitch)), z: z - (TRAILS.walk + (TRAILS.run - TRAILS.walk) * run) * big, pitch };
}
