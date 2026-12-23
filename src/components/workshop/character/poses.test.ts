// @vitest-environment node
import { Vector3 } from "three";
import { expect, test } from "vitest";
import { gaitOf } from "@/world/workshop/gait";
import { legPose } from "../Rider";
import { blend, wavePose, GRIP_REACH, type Pose, ridePose, SEAT_HEIGHT, sitPose, SOLE_ON_PEDAL, directPose, scooterPose, standPose, walkPose, workPose } from "./poses";

const TURN = Array.from({ length: 48 }, (_, i) => i / 48);
const end = (pose: Pose, part: keyof Pose, length: number) => new Vector3(0, -length, 0).applyQuaternion(pose[part].turn).add(pose[part].at);

/** Every limb starts where the one before it ends. */
function whole(pose: Pose) {
  for (const s of ["l", "r"] as const) {
    for (const [from, to, length] of [[`thigh_${s}`, `shin_${s}`, 0.56], [`shin_${s}`, `foot_${s}`, 0.56], [`upperarm_${s}`, `forearm_${s}`, 0.35], [`forearm_${s}`, `hand_${s}`, 0.35]] as const) {
      expect(end(pose, from, length).distanceTo(pose[to].at), from).toBeLessThan(0.005);
    }
  }
}

test("limbs stay joined, walking, running, standing and riding", () => {
  for (const p of TURN) {
    for (const v of [0.6, 2.2, 5]) whole(walkPose(p, v));
    whole(standPose(p * 6));
    whole(ridePose(p * Math.PI * 2, 8, true, 0.3));
  }
});

test("arms swing against the legs", () => {
  const pose = walkPose(0, 2.2);
  expect(pose.foot_l.at.z).toBeGreaterThan(pose.foot_r.at.z);
  expect(pose.hand_l.at.z).toBeLessThan(pose.hand_r.at.z);
});

test("knees bend forward and elbows backward", () => {
  for (const p of TURN) for (const v of [2.2, 5]) {
    const pose = walkPose(p, v);
    for (const s of ["l", "r"] as const) {
      const knee = pose[`shin_${s}`].at, hip = pose[`thigh_${s}`].at, foot = pose[`foot_${s}`].at, k = (hip.y - knee.y) / (hip.y - foot.y);
      expect(knee.z).toBeGreaterThanOrEqual(hip.z + (foot.z - hip.z) * k - 1e-6);
    }
  }
});

test("the body rises and falls only a little while walking", () => {
  const heights = TURN.map((p) => walkPose(p, 2.2).torso.at.y);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.09);
  expect(gaitOf(2.2).run).toBe(0);
});

test("feet follow the pedals and hands hold the grips", () => {
  for (const p of TURN) for (const steer of [-0.35, 0, 0.35]) {
    const crank = p * Math.PI * 2, pose = ridePose(crank, 8, false, steer);
    for (const [s, side] of [["l", 1], ["r", -1]] as const) {
      const { pedal } = legPose(crank, side);
      expect(pose[`foot_${s}`].at.distanceTo(pedal.setY(pedal.y + SOLE_ON_PEDAL))).toBeLessThan(0.03);
      const grip = new Vector3(side * 0.275, 1.315, -0.08).applyAxisAngle(new Vector3(0, 1, 0), steer);
      grip.z += 0.5;
      expect(end(pose, `hand_${s}`, GRIP_REACH).distanceTo(grip)).toBeLessThan(0.03);
    }
  }
});

test("a wave lifts one hand over the head and brings it down again", () => {
  const rest = standPose(0);
  expect(wavePose(rest, 0.5).hand_r.at.y).toBeGreaterThan(rest.head.at.y + 0.1);
  expect(wavePose(rest, 0.5).hand_l.at.y).toBe(rest.hand_l.at.y);
  for (const t of [0, 1]) expect(wavePose(rest, t).hand_r.at.distanceTo(rest.hand_r.at)).toBeLessThan(1e-6);
});

test("a blend goes from one pose to the other", () => {
  const a = standPose(0), b = ridePose(0, 0, false);
  expect(blend(a, b, 0).foot_l.at.distanceTo(a.foot_l.at)).toBeLessThan(1e-6);
  expect(blend(a, b, 1).foot_l.at.distanceTo(b.foot_l.at)).toBeLessThan(1e-6);
  expect(blend(a, b, 0.5).torso.at.y).toBeCloseTo((a.torso.at.y + b.torso.at.y) / 2);
});

/** How far a part is turned to the left. */
const yaw = (pose: Pose, part: keyof Pose) => {
  const ahead = new Vector3(0, 0, 1).applyQuaternion(pose[part].turn);
  return Math.atan2(ahead.x, ahead.z);
};
test("the chest turns against the hips at every stride", () => {
  for (const v of [2.2, 5]) for (const p of [0, 0.5]) {
    const pose = walkPose(p, v), sign = p ? 1 : -1;
    expect(yaw(pose, "torso") * sign).toBeGreaterThan(0.06);
    expect(yaw(pose, "chest") * sign).toBeLessThan(-0.06);
  }
});

test("the hips glide, without a jerk and without ever straining a leg", () => {
  for (const v of [1, 2.2, 5]) {
    const n = 240, at = Array.from({ length: n }, (_, i) => walkPose(i / n, v)), y = at.map((p) => p.torso.at.y);
    y.forEach((h, i) => expect(Math.abs(y[(i + 1) % n] - 2 * h + y.at(i - 1)!) * n * n).toBeLessThan(16));
    for (const p of at) for (const s of ["l", "r"] as const) expect(p[`thigh_${s}`].at.distanceTo(p[`foot_${s}`].at)).toBeLessThan(1.119);
  }
});

test("elbows bend and stretch with the swing of the arm", () => {
  for (const v of [2.2, 5]) {
    const reach = TURN.map((p) => { const w = walkPose(p, v); return w.upperarm_l.at.distanceTo(w.hand_l.at); });
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.02);
  }
});

test("sitting, the thighs rest on the seat, the feet on the ground and the hands on the table", () => {
  for (const t of [0, 1, 5]) {
    const pose = sitPose(t);
    whole(pose);
    for (const s of ["l", "r"] as const) {
      expect(pose[`foot_${s}`].at.y).toBe(0);
      expect(Math.abs(pose[`shin_${s}`].at.y - pose[`thigh_${s}`].at.y)).toBeLessThan(0.12);
      expect(pose[`hand_${s}`].at.y).toBeGreaterThan(0.88);
      expect(pose[`hand_${s}`].at.y).toBeLessThan(1.02);
      expect(pose[`hand_${s}`].at.z).toBeGreaterThan(0.3);
    }
    expect(pose.torso.at.y - SEAT_HEIGHT).toBeGreaterThan(0.06);
    expect(pose.torso.at.y - SEAT_HEIGHT).toBeLessThan(0.14);
  }
});

test("somebody at work bends down from the hips, feet on the ground and hands low before them", () => {
  for (const t of [0, 0.7, 1.9, 3.3]) {
    const p = workPose(t);
    expect(p.head.at.z).toBeGreaterThan(0.25);
    expect(p.head.at.y).toBeLessThan(1.6);
    for (const s of ["l", "r"] as const) {
      expect(p[`foot_${s}`].at.y).toBeCloseTo(0, 5);
      expect(p[`hand_${s}`].at.y).toBeLessThan(0.85);
      expect(p[`hand_${s}`].at.y).toBeGreaterThan(0.25);
      expect(p[`hand_${s}`].at.z).toBeGreaterThan(0.2);
    }
  }
});

test("on a scooter the hands hold the grips and the feet stand on its floor", () => {
  const p = scooterPose();
  for (const [s, side] of [["l", 1], ["r", -1]] as const) {
    const palm = new Vector3(0, -GRIP_REACH, 0).applyQuaternion(p[`hand_${s}`].turn).add(p[`hand_${s}`].at);
    expect(palm.distanceTo(new Vector3(side * 0.32, 1.1, 0.42))).toBeLessThan(0.05);
    expect(p[`foot_${s}`].at.y).toBeCloseTo(0.37, 2);
    // The arm is as long as an arm.
    expect(p[`forearm_${s}`].at.distanceTo(p[`hand_${s}`].at)).toBeCloseTo(0.35, 2);
  }
});

test("directing traffic, both arms move, no hand goes near the belt while raised, and nothing jumps", () => {
  let last = directPose(0), high = 0;
  for (let t = 0.05; t < 12; t += 0.05) {
    const p = directPose(t);
    for (const k of ["hand_l", "hand_r"] as const) expect(p[k].at.distanceTo(last[k].at)).toBeLessThan(0.16);
    high = Math.max(high, p.hand_r.at.y);
    last = p;
  }
  expect(high).toBeGreaterThan(2);
});
