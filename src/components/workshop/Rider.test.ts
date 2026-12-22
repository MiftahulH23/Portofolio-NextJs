// @vitest-environment node
import { expect, test } from "vitest";
import { InstancedMesh, Matrix4, Mesh, Vector3 } from "three";
import { createRider, legPose } from "./Rider";

const ANGLES = Array.from({ length: 32 }, (_, i) => (i / 32) * Math.PI * 2);

test("the knee bends forward and both leg halves keep their length", () => {
  for (const side of [-1, 1] as const) {
    for (const a of ANGLES) {
      const { hip, knee, pedal } = legPose(a, side);
      expect(Math.abs(hip.distanceTo(knee) - 0.56)).toBeLessThan(0.005);
      expect(Math.abs(knee.distanceTo(pedal) - 0.56)).toBeLessThan(0.005);
      expect(knee.z).toBeGreaterThan((hip.z + pedal.z) / 2);
    }
  }
});

test("the pedals are opposite each other", () => {
  for (const a of ANGLES) {
    const l = legPose(a, 1).pedal, r = legPose(a, -1).pedal;
    expect((l.y + r.y) / 2).toBeCloseTo(0.48, 6);
    expect((l.z + r.z) / 2).toBeCloseTo(0, 6);
    expect(Math.hypot(l.y - r.y, l.z - r.z)).toBeCloseTo(0.34, 6);
    expect(l.x).toBeCloseTo(-r.x, 6);
  }
});

test("pedalling forward carries the top foot forward", () => {
  // A quarter turn after pointing forward, the right pedal is at the bottom.
  expect(legPose(0, -1).pedal.z).toBeCloseTo(0.17, 6);
  expect(legPose(Math.PI / 2, -1).pedal.y).toBeCloseTo(0.31, 6);
});

test("left and right limbs are drawn together, each in its own place", () => {
  const rider = createRider();
  rider.pose(1, 0, false);
  const drawn = rider.group.children.filter((c) => c instanceof Mesh);
  expect(drawn.length).toBeLessThanOrEqual(7);
  const at = new Matrix4(), starts = drawn.flatMap((m) => (m instanceof InstancedMesh ? [0, 1].map((i) => (m.getMatrixAt(i, at), new Vector3().setFromMatrixPosition(at))) : []));
  for (const side of [-1, 1] as const) {
    const { hip, knee } = legPose(1, side);
    for (const joint of [hip, knee]) expect(Math.min(...starts.map((p) => p.distanceTo(joint)))).toBeLessThan(1e-5);
  }
  rider.dispose();
});
