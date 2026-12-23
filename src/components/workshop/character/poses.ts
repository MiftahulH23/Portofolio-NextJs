import { Quaternion, Vector3 } from "three";
import { footAt, gaitOf, strideOf } from "@/world/workshop/gait";
import { smoothstep } from "@/world/workshop/island";
import { joint, legPose } from "../Rider";

const SIDES = [["l", 1], ["r", -1]] as const;
type Side = (typeof SIDES)[number][0];
export type Part = "torso" | "chest" | "head" | `${"upperarm" | "forearm" | "hand" | "thigh" | "shin" | "foot"}_${Side}`;
/** Where each part's joint is, and how the part is turned from hanging straight down, measured from the ground under the figure. */
export type Pose = Record<Part, { at: Vector3; turn: Quaternion }>;

const LEG = 0.56, ARM = 0.35;
/** Of the model, standing: the hips' height, then joints measured from the hips. */
const HIPS = 1.12, HIP_X = 0.13, SHOULDER = new Vector3(0.21, 0.547, 0), NECK = new Vector3(0, 0.56, -0.02);
/** Where the chest turns on the hips. */
export const WAIST = new Vector3(0, 0.16, 0);
/** The longest a leg gets, so that no knee ever locks. */
const STRETCH = 2 * LEG * 0.996;
const DOWN = new Vector3(0, -1, 0), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

const dir = new Vector3();
const toward = (from: Vector3, to: Vector3) => new Quaternion().setFromUnitVectors(DOWN, dir.subVectors(to, from).normalize());
const about = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle);

/** The hips, and the chest above the waist, which turn on their own; the head sits on the chest. */
function trunk(hips: Vector3, pelvis: Quaternion, chest: Quaternion, head: Quaternion) {
  const waist = WAIST.clone().applyQuaternion(pelvis).add(hips);
  return { torso: { at: hips, turn: pelvis }, chest: { at: waist, turn: chest }, head: { at: NECK.clone().sub(WAIST).applyQuaternion(chest).add(waist), turn: head } };
}
/** The same in one piece: leaning forward, with the head kept nearly level and turned by `look`. */
function upright(hips: Vector3, lean: number, level = 1, look = 0) {
  const turn = about(X, lean);
  return trunk(hips, turn, turn.clone(), about(Y, look).multiply(about(X, lean * (1 - level))));
}
const shoulderOf = (chest: Pose["chest"], side: number) => SHOULDER.clone().setX(SHOULDER.x * side).sub(WAIST).applyQuaternion(chest.turn).add(chest.at);

function leg(s: Side, hip: Vector3, foot: Vector3, pitch: number, out = 0) {
  const knee = joint(hip, foot, LEG, Z);
  return { [`thigh_${s}`]: { at: hip, turn: toward(hip, knee) }, [`shin_${s}`]: { at: knee, turn: toward(knee, foot) }, [`foot_${s}`]: { at: foot, turn: about(Y, out).multiply(about(X, pitch)) } } as Partial<Pose>;
}
/** An arm that swings `swing` forward with its elbow bent by `bend`, held `out` from the body. */
function swinging(s: Side, side: number, shoulder: Vector3, swing: number, bend: number, out: number) {
  const outward = about(Z, side * out), upper = outward.clone().multiply(about(X, -swing)), lower = outward.multiply(about(X, -swing - bend));
  const elbow = DOWN.clone().multiplyScalar(ARM).applyQuaternion(upper).add(shoulder), wrist = DOWN.clone().multiplyScalar(ARM).applyQuaternion(lower).add(elbow);
  return { [`upperarm_${s}`]: { at: shoulder, turn: upper }, [`forearm_${s}`]: { at: elbow, turn: lower }, [`hand_${s}`]: { at: wrist, turn: lower.clone() } } as Partial<Pose>;
}

/** `t` in seconds: the figure breathes and shifts its weight a little. */
export function standPose(t: number): Pose {
  const sway = Math.sin(t * 0.7) * 0.008, breath = Math.sin(t * 1.7), hips = new Vector3(sway, HIPS - 0.012, 0), body = upright(hips, 0.012 + breath * 0.006, 1, Math.sin(t * 0.31) * 0.12);
  const parts = SIDES.map(([s, side]) => ({ ...leg(s, hips.clone().setX(hips.x + side * HIP_X), new Vector3(side * 0.14, 0, side * 0.025), 0), ...swinging(s, side, shoulderOf(body.chest, side), 0.03 + breath * 0.008, 0.2, 0.09) }));
  return Object.assign(body, ...parts);
}

/** Height of the bench that `sitPose` sits on. */
export const SEAT_HEIGHT = 0.55;
/** Sitting at a table, the forearms on its edge. */
export function sitPose(t: number): Pose {
  const breath = Math.sin(t * 1.6), hips = new Vector3(0, SEAT_HEIGHT + 0.095, 0), body = upright(hips, 0.13 + breath * 0.006, 0.8, Math.sin(t * 0.27) * 0.15);
  const parts = SIDES.map(([s, side]) => ({ ...leg(s, hips.clone().setX(side * HIP_X), new Vector3(side * 0.15, 0, 0.47 + side * 0.03), 0, side * 0.1), ...swinging(s, side, shoulderOf(body.chest, side), 0.5, 1.13 + breath * 0.01, 0.1) }));
  return Object.assign(body, ...parts);
}

/** Bent over work near the ground, now one hand lower, now the other. */
export function workPose(t: number): Pose {
  const dip = Math.sin(t * 1.1), hips = new Vector3(0, HIPS - 0.16, -0.16), body = upright(hips, 1.02 + dip * 0.05, 0.62);
  const parts = SIDES.map(([s, side]) => {
    const shoulder = shoulderOf(body.chest, side), reach = 0.5 + 0.5 * Math.sin(t * 2.2 + side * 1.4);
    const wrist = new Vector3(side * (0.17 - 0.06 * reach), shoulder.y - 0.56 - 0.09 * reach, shoulder.z + 0.16 + 0.1 * reach), elbow = joint(shoulder, wrist, ARM, new Vector3(side * 0.7, 0, -1)), turn = toward(elbow, wrist);
    return { ...leg(s, hips.clone().setX(side * HIP_X), new Vector3(side * 0.17, 0, side * 0.12), 0, side * 0.12), [`upperarm_${s}`]: { at: shoulder, turn: toward(shoulder, elbow) }, [`forearm_${s}`]: { at: elbow, turn }, [`hand_${s}`]: { at: wrist, turn: turn.clone() } };
  });
  return Object.assign(body, ...parts);
}

/** A scooter's grips, its floor for the feet, and where its rider sits. */
const SCOOTER = { grip: new Vector3(0.32, 1.1, 0.42), floor: new Vector3(0.15, 0.37, 0.2), seat: new Vector3(0, 0.96, -0.24) };
/** Riding a scooter, sitting up. */
export function scooterPose(): Pose {
  const body = upright(SCOOTER.seat.clone(), 0.17, 0.95);
  const parts = SIDES.map(([s, side]) => {
    const shoulder = shoulderOf(body.chest, side), grip = SCOOTER.grip.clone().setX(SCOOTER.grip.x * side), hand = about(X, REACH_DOWN - Math.PI / 2).multiply(about(Y, (-side * Math.PI) / 2));
    const wrist = DOWN.clone().multiplyScalar(-GRIP_REACH).applyQuaternion(hand).add(grip), elbow = joint(shoulder, wrist, ARM, new Vector3(side * 0.7, -1, -0.2));
    return { ...leg(s, SCOOTER.seat.clone().setX(side * HIP_X), SCOOTER.floor.clone().setX(SCOOTER.floor.x * side), 0, side * 0.1), [`upperarm_${s}`]: { at: shoulder, turn: toward(shoulder, elbow) }, [`forearm_${s}`]: { at: elbow, turn: toward(elbow, wrist) }, [`hand_${s}`]: { at: wrist, turn: hand } };
  });
  return Object.assign(body, ...parts);
}

/** Directing traffic by hand: one arm out while the other waves people on, then a hand raised to stop. */
export function directPose(t: number): Pose {
  const pose = standPose(t), k = t % 9, on = smoothstep(0.3, 1.1, k) * (1 - smoothstep(4.4, 5.2, k)), halt = smoothstep(5.3, 6.1, k) * (1 - smoothstep(8, 8.8, k)), beckon = 0.5 - 0.5 * Math.cos(k * 3.4);
  const arm = (s: Side, upper: Quaternion, lower: Quaternion, palm: number) => {
    const shoulder = pose[`upperarm_${s}`].at, elbow = DOWN.clone().multiplyScalar(ARM).applyQuaternion(upper).add(shoulder), wrist = DOWN.clone().multiplyScalar(ARM).applyQuaternion(lower).add(elbow), turn = lower.clone().multiply(about(Y, palm));
    return { [`upperarm_${s}`]: { at: shoulder, turn: upper }, [`forearm_${s}`]: { at: elbow, turn }, [`hand_${s}`]: { at: wrist, turn: turn.clone() } } as Partial<Pose>;
  };
  const waving = { ...pose, ...arm("l", about(Z, 1.5), about(Z, 1.55), 0), ...arm("r", about(Z, -1.3), about(Z, -1.6 - 1.2 * beckon), -Math.PI / 2) };
  const stopping = { ...pose, ...arm("r", about(X, -2.1), about(X, -2.75), Math.PI) };
  return on > 0 ? blend(pose, waving, on) : halt > 0 ? blend(pose, stopping, halt) : pose;
}

const TOP = HIPS - 0.02, TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The smaller of two, rounded off where they cross. */
const softMin = (a: number, b: number, k = 0.03) => (a + b - Math.sqrt((a - b) ** 2 + k * k)) / 2;

/** An arm in full swing: `s` from -1, all the way back, to 1; the forearm follows a little `late`r. */
function striding(s: Side, side: number, shoulder: Vector3, turned: number, swing: number, late: number, run: number, big: number) {
  const upper = about(Y, turned).multiply(about(Z, side * mix(0.1, 0.16, run))).multiply(about(X, -(swing * mix(0.42, 0.68, run) + mix(0.02, -0.3, run)) * big));
  const bend = mix(0.2, mix(0.32 + 0.2 * late, 1.5 + 0.18 * late, run), big), inward = mix(0.12, 0.42, run) * big;
  const lower = upper.clone().multiply(about(Y, -side * inward)).multiply(about(X, -bend));
  const elbow = DOWN.clone().multiplyScalar(ARM).applyQuaternion(upper).add(shoulder), wrist = DOWN.clone().multiplyScalar(ARM).applyQuaternion(lower).add(elbow);
  return { [`upperarm_${s}`]: { at: shoulder, turn: upper }, [`forearm_${s}`]: { at: elbow, turn: lower }, [`hand_${s}`]: { at: wrist, turn: lower.clone().multiply(about(X, -0.12 - 0.2 * run + 0.16 * late * big)) } } as Partial<Pose>;
}

/** `p` is how far through a stride, 0 to 1, starting as the left foot is put down; `v` the speed. */
export function walkPose(p: number, v: number): Pose {
  const g = gaitOf(v), { run } = g, big = strideOf(g), feet = SIDES.map(([s, side], i) => ({ s, side, x: side * mix(0.1, 0.07, run * big), ...footAt((((p + i * 0.5) % 1) + 1) % 1, g) }));
  // `ahead` is 1 with the left foot in front, `over` 1 with the weight on the left one.
  const ahead = Math.cos(TAU * p) * big, over = Math.sin(TAU * p) * big, beat = Math.cos(2 * TAU * (p - mix(0.01, g.duty / 2, run)));
  const lean = mix(0.035, 0.13, run) + 0.012 * beat * big;
  const pelvis = about(Y, -0.13 * ahead).multiply(about(Z, 0.05 * over)).multiply(about(X, lean));
  const turned = mix(0.12, 0.2, run) * ahead, chest = about(Y, turned).multiply(about(Z, -0.03 * over)).multiply(about(X, lean + mix(0.015, 0.07, run)));
  const hipAt = (side: number) => new Vector3(side * HIP_X, 0, 0).applyQuaternion(pelvis), sway = mix(0.024, 0.012, run) * over;
  const most = feet.map((f) => {
    const hip = hipAt(f.side);
    return f.y - hip.y + Math.sqrt(STRETCH ** 2 - (f.z - hip.z) ** 2 - (f.x - hip.x - sway) ** 2);
  });
  // Lowest as a foot lands, highest as the other one passes; never higher than the legs reach.
  const height = softMin(TOP - big * (mix(0.052, 0.14, run) + mix(0.026, 0.04, run) * beat), softMin(most[0], most[1]));
  const hips = new Vector3(sway, height, 0), body = trunk(hips, pelvis, chest, about(Y, turned * 0.15).multiply(about(X, lean * 0.3 - 0.015 * beat * big)));
  const parts = feet.map(({ s, side, x, y, z, pitch }) => {
    const swing = (late: number) => -side * Math.cos(TAU * (p - late));
    return { ...leg(s, hipAt(side).add(hips), new Vector3(x, y, z), pitch, side * 0.08), ...striding(s, side, shoulderOf(body.chest, side), turned * 0.5, swing(0.03), swing(0.1), run, big) };
  });
  return Object.assign(body, ...parts);
}

/** The bike's grips, and the steering axis they turn around. */
const GRIP = { x: 0.275, y: 1.315, z: 0.42 }, STEERING_Z = 0.5;
/** From the wrist to the middle of the palm, which rests on the grip; the sole rides this far above the pedal's middle. */
export const GRIP_REACH = 0.08, SOLE_ON_PEDAL = 0.012;
const SEAT = new Vector3(0, 1.2, -0.26), RIDING_LEAN = 0.3, REACH_DOWN = 0.75;

export function ridePose(crank: number, v: number, gas: boolean, steer = 0): Pose {
  const lift = gas ? Math.abs(Math.sin(crank)) * 0.012 : 0, hips = SEAT.clone().setY(SEAT.y + lift), body = upright(hips, RIDING_LEAN + Math.min(0.2, Math.max(0, v) * 0.007), 0.85, steer * 0.5);
  const parts = SIDES.map(([s, side]) => {
    const { hip, pedal } = legPose(crank, side), foot = pedal.setY(pedal.y + SOLE_ON_PEDAL), shoulder = shoulderOf(body.chest, side);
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
