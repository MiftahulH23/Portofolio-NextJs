import { Quaternion, Vector3 } from "three";
import { footAt, gaitOf } from "@/world/workshop/gait";
import { smoothstep } from "@/world/workshop/island";
import { joint, legPose } from "../Rider";

const SIDES = [["l", 1], ["r", -1]] as const;
type Side = (typeof SIDES)[number][0];
export type Part = "torso" | "head" | `${"upperarm" | "forearm" | "hand" | "thigh" | "shin" | "foot"}_${Side}`;
/** Where each part's joint is, and how the part is turned from hanging straight down, measured from the ground under the figure. */
export type Pose = Record<Part, { at: Vector3; turn: Quaternion }>;

const LEG = 0.56, ARM = 0.35;
/** Of the model, standing: the hips' height, then joints measured from the hips. */
const HIPS = 1.12, HIP_X = 0.13, SHOULDER = new Vector3(0.21, 0.547, 0), NECK = new Vector3(0, 0.56, -0.02);
/** The longest a leg gets, so that no knee ever locks. */
const STRETCH = 2 * LEG * 0.996;
const DOWN = new Vector3(0, -1, 0), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

const dir = new Vector3();
const toward = (from: Vector3, to: Vector3) => new Quaternion().setFromUnitVectors(DOWN, dir.subVectors(to, from).normalize());
const about = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle);

/** The torso and head: `lean` forward from the hips, `twist` to the left, and the head kept level by `level`, 0 to 1. */
function trunk(hips: Vector3, lean: number, twist = 0, level = 1, look = 0) {
  const turn = about(Y, twist).multiply(about(X, lean));
  return { torso: { at: hips, turn }, head: { at: NECK.clone().applyQuaternion(turn).add(hips), turn: about(Y, twist * (1 - level) + look).multiply(about(X, lean * (1 - level))) } };
}
const shoulderOf = (torso: Pose["torso"], side: number) => SHOULDER.clone().setX(SHOULDER.x * side).applyQuaternion(torso.turn).add(torso.at);

function leg(s: Side, hip: Vector3, foot: Vector3, pitch: number) {
  const knee = joint(hip, foot, LEG, Z);
  return { [`thigh_${s}`]: { at: hip, turn: toward(hip, knee) }, [`shin_${s}`]: { at: knee, turn: toward(knee, foot) }, [`foot_${s}`]: { at: foot, turn: about(X, pitch) } } as Partial<Pose>;
}
/** An arm that swings `swing` forward with its elbow bent by `bend`, held `out` from the body. */
function swinging(s: Side, side: number, shoulder: Vector3, swing: number, bend: number, out: number) {
  const outward = about(Z, side * out), upper = outward.clone().multiply(about(X, -swing)), lower = outward.multiply(about(X, -swing - bend));
  const elbow = DOWN.clone().multiplyScalar(ARM).applyQuaternion(upper).add(shoulder), wrist = DOWN.clone().multiplyScalar(ARM).applyQuaternion(lower).add(elbow);
  return { [`upperarm_${s}`]: { at: shoulder, turn: upper }, [`forearm_${s}`]: { at: elbow, turn: lower }, [`hand_${s}`]: { at: wrist, turn: lower.clone() } } as Partial<Pose>;
}

/** `t` in seconds: the figure breathes and shifts its weight a little. */
export function standPose(t: number): Pose {
  const sway = Math.sin(t * 0.7) * 0.008, breath = Math.sin(t * 1.7), hips = new Vector3(sway, HIPS - 0.012, 0), body = trunk(hips, 0.012 + breath * 0.006, 0, 1, Math.sin(t * 0.31) * 0.12);
  const parts = SIDES.map(([s, side]) => ({ ...leg(s, hips.clone().setX(hips.x + side * HIP_X), new Vector3(side * 0.14, 0, side * 0.025), 0), ...swinging(s, side, shoulderOf(body.torso, side), 0.03 + breath * 0.008, 0.2, 0.09) }));
  return Object.assign(body, ...parts);
}

const TOP = HIPS - 0.02;
/** `p` is how far through a stride, 0 to 1, starting as the left foot is put down; `v` the speed. */
export function walkPose(p: number, v: number): Pose {
  const g = gaitOf(v), feet = SIDES.map(([s, side], i) => ({ s, side, ...footAt((((p + i * 0.5) % 1) + 1) % 1, g) })), big = Math.min(1, g.reach / 0.42);
  const height = Math.min(TOP - 0.05 * g.run, ...feet.map((f) => f.y + Math.sqrt(STRETCH ** 2 - f.z ** 2)));
  const ahead = feet[0].z / g.reach || 0, hips = new Vector3(0, height, 0), body = trunk(hips, 0.03 + 0.17 * g.run, ahead * -0.07 * big, 0.85);
  const parts = feet.map(({ s, side, y, z, pitch }) => ({
    ...leg(s, new Vector3(side * HIP_X, height, 0), new Vector3(side * (0.12 - 0.03 * g.run), y, z), pitch),
    ...swinging(s, side, shoulderOf(body.torso, side), (-ahead * side * (0.4 + 0.35 * g.run) - 0.15 * g.run) * big, 0.28 + 1.2 * g.run, 0.08),
  }));
  return Object.assign(body, ...parts);
}

/** The bike's grips, and the steering axis they turn around. */
const GRIP = { x: 0.275, y: 1.315, z: 0.42 }, STEERING_Z = 0.5;
/** From the wrist to the middle of the palm, which rests on the grip; the sole rides this far above the pedal's middle. */
export const GRIP_REACH = 0.08, SOLE_ON_PEDAL = 0.012;
const SEAT = new Vector3(0, 1.2, -0.26), RIDING_LEAN = 0.3, REACH_DOWN = 0.75;

export function ridePose(crank: number, v: number, gas: boolean, steer = 0): Pose {
  const lift = gas ? Math.abs(Math.sin(crank)) * 0.012 : 0, hips = SEAT.clone().setY(SEAT.y + lift), body = trunk(hips, RIDING_LEAN + Math.min(0.2, Math.max(0, v) * 0.007), 0, 0.85, steer * 0.5);
  const parts = SIDES.map(([s, side]) => {
    const { hip, pedal } = legPose(crank, side), foot = pedal.setY(pedal.y + SOLE_ON_PEDAL), shoulder = shoulderOf(body.torso, side);
    const yaw = about(Y, steer), grip = new Vector3(side * GRIP.x, GRIP.y, GRIP.z - STEERING_Z).applyQuaternion(yaw);
    grip.z += STEERING_Z;
    // Palm down with the thumb inside, the fingers over the front of the bar.
    const hand = yaw.multiply(about(X, REACH_DOWN - Math.PI / 2)).multiply(about(Y, (-side * Math.PI) / 2)), wrist = DOWN.clone().multiplyScalar(-GRIP_REACH).applyQuaternion(hand).add(grip);
    const elbow = joint(shoulder, wrist, ARM, new Vector3(side * 0.6, -1, -0.35));
    return { ...leg(s, hip, foot, 0.12 + 0.14 * side * Math.cos(crank)), [`upperarm_${s}`]: { at: shoulder, turn: toward(shoulder, elbow) }, [`forearm_${s}`]: { at: elbow, turn: toward(elbow, wrist) }, [`hand_${s}`]: { at: wrist, turn: hand } };
  });
  return Object.assign(body, ...parts);
}

/** Each part on its way from one pose to another. */
export function blend(a: Pose, b: Pose, t: number): Pose {
  return Object.fromEntries((Object.keys(a) as Part[]).map((k) => [k, { at: a[k].at.clone().lerp(b[k].at, t), turn: a[k].turn.clone().slerp(b[k].turn, t) }])) as Pose;
}

/** The right hand raised and waved from side to side; `t` from 0 to 1 is the whole greeting. */
export function wavePose(pose: Pose, t: number): Pose {
  const up = smoothstep(0, 0.22, t) * (1 - smoothstep(0.8, 1, t)), shoulder = pose.upperarm_r.at;
  const upper = about(Z, -1.75), lower = about(Z, -2.85 + 0.38 * Math.sin(t * Math.PI * 6));
  const elbow = DOWN.clone().multiplyScalar(ARM).applyQuaternion(upper).add(shoulder), wrist = DOWN.clone().multiplyScalar(ARM).applyQuaternion(lower).add(elbow);
  // The forearm turns about itself, so that the palm faces ahead.
  const palm = lower.clone().multiply(about(Y, -Math.PI / 2));
  return blend(pose, { ...pose, upperarm_r: { at: shoulder, turn: upper }, forearm_r: { at: elbow, turn: palm }, hand_r: { at: wrist, turn: palm.clone() } }, up);
}
