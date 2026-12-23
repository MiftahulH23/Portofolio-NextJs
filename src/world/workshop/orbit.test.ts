// @vitest-environment node
import { expect, test } from "vitest";
import { cameraSpot, createOrbit, drag, settle, roomBehind, talkHeading } from "./orbit";

const DT = 1 / 60;
const wait = (o: ReturnType<typeof createOrbit>, seconds: number, v: number) => {
  for (let t = 0; t < seconds; t += DT) settle(o, DT, v);
};
const looking = () => {
  const o = createOrbit();
  o.held = true;
  drag(o, 500, 0);
  return o;
};

test("untouched, the camera sits behind the rider and looks ahead", () => {
  const { side, back, ahead } = cameraSpot(createOrbit(), 6, 5);
  expect([side, back, ahead]).toEqual([0, 6, 5]);
});

test("dragging far enough shows the rider from the front", () => {
  const o = createOrbit();
  let front = false;
  for (let i = 0; i < 200; i++) {
    drag(o, 5, 0);
    const c = cameraSpot(o, 6, 5);
    expect(Math.hypot(c.side, c.back)).toBeCloseTo(6);
    if (c.back < -5.9) {
      front = true;
      expect(c.ahead).toBeLessThan(0.05);
    }
  }
  expect(front).toBe(true);
});

test("tilt stays between ground level and a high view", () => {
  const o = createOrbit();
  drag(o, 0, 9999);
  const high = o.tilt;
  drag(o, 0, -99999);
  expect(high).toBeLessThanOrEqual(1);
  expect(o.tilt).toBeGreaterThanOrEqual(-0.3);
});

test("standing still, the chosen view stays", () => {
  const o = looking(), yaw = o.yaw;
  o.held = false;
  wait(o, 10, 0);
  expect(o.yaw).toBe(yaw);
});

test("while riding, the view waits, then returns behind the rider", () => {
  const o = looking(), yaw = o.yaw;
  wait(o, 10, 15);
  expect(o.yaw).toBe(yaw);
  o.held = false;
  wait(o, 1, 15);
  expect(o.yaw).toBe(yaw);
  wait(o, 5, 15);
  expect(Math.abs(o.yaw)).toBeLessThan(0.05);
});

test("the camera comes closer rather than sit inside a tree", () => {
  const tree = { x: 0, z: -6, r: 0.45 }, rider = { x: 0, z: 0 };
  expect(roomBehind(rider, { x: 0, z: -6.4 }, [])).toBe(1);
  const t = roomBehind(rider, { x: 0, z: -6.4 }, [tree]);
  expect(t).toBeLessThan(0.8);
  expect(t).toBeGreaterThanOrEqual(0.35);
  expect(roomBehind(rider, { x: 6, z: 0 }, [tree])).toBe(1);
});

test("something beside the rider does not pull the camera in, a wall behind does", () => {
  const rider = { x: 0, z: 0 }, behind = { x: 0, z: -7 };
  expect(roomBehind(rider, behind, [{ x: 1.6, z: 0, r: 0.45 }])).toBe(1);
  const wall = Array.from({ length: 12 }, (_, i) => ({ x: 4.6, z: 4 - i * 2, r: 3.6 }));
  expect(roomBehind(rider, behind, wall)).toBe(1);
  expect(roomBehind(rider, behind, [{ x: 0, z: -5, r: 2 }])).toBeLessThan(0.6);
});

test("in a talk the view swings to the side with more room, so both can be seen", () => {
  const me = { x: 0, z: 0 }, other = { x: 0, z: 2.3 }, back = 3.4;
  const eye = (h: number) => ({ x: -Math.sin(h) * back, z: -Math.cos(h) * back });
  for (const [tall, side] of [[[{ x: -2, z: -2.4, r: 1 }], -1], [[{ x: 2, z: -2.4, r: 1 }], 1]] as const) {
    const h = talkHeading(me, other, tall), e = eye(h), a = Math.atan2(me.x - e.x, me.z - e.z), b = Math.atan2(other.x - e.x, other.z - e.z);
    expect(Math.abs(a - b)).toBeGreaterThan(0.18);
    expect(Math.abs(a - b)).toBeLessThan(0.4);
    // Away from what stands on the other side.
    expect(Math.sign(e.x)).toBe(-side);
  }
});
