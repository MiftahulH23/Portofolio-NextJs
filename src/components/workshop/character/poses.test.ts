// @vitest-environment node
import { Vector3 } from "three";
import { expect, test } from "vitest";
import { gaitOf } from "@/world/workshop/gait";
import { legPose } from "../Rider";
import { GRIP_REACH, type Pose, ridePose, SOLE_ON_PEDAL, standPose, walkPose } from "./poses";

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
