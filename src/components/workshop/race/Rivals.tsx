"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type Camera, Color, Euler, type Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Tier } from "@/world/store";
import { type Rival, RIDERS } from "@/world/workshop/race/rivals";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { bake } from "../instances";
import { ModelBoundary } from "../ModelBoundary";
import { limbParts, riderPose, torso } from "../Rider";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { cyclist } from "./cyclist";

const COUNT = 3, WHEEL_RADIUS = 0.46, STEER = 0.35;
/** Nearer than this a rival is the full bicycle with moving legs. */
const NEAR: Record<Tier, number> = { high: 24, low: 22 };
/** Metres behind the camera that still count as in view. */
const BEHIND = 4;
const way = new Vector3(), off = new Vector3();
/** How this rival is drawn from here: in full, as a plain figure, or not at all. */
function seen(camera: Camera, { ride: { bike, y } }: Rival, near: number): "full" | "plain" | null {
  camera.getWorldDirection(way);
  off.set(bike.x, y, bike.z).sub(camera.position);
  return off.dot(way) < -BEHIND ? null : off.length() < near ? "full" : "plain";
}

const placeAt = (m: Matrix4, { ride: { bike, y, pitch } }: Rival, turn: Quaternion, euler: Euler, at: Vector3, one: Vector3) =>
  m.compose(at.set(bike.x, y, bike.z), turn.setFromEuler(euler.set(pitch, bike.heading, bike.lean, "YXZ")), one);

/** Far off, and as the shadow of all of them: a plain figure in one piece. */
function Plain({ ride, near, shadow }: { ride: RideRef; near: number; shadow: boolean }) {
  const m = useMemo(() => {
    const figure = cyclist(true), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    // Draws nothing itself; the shadow map does not look at this.
    const unseen = new MeshStandardMaterial({ colorWrite: false, depthWrite: false });
    const shown = new InstancedMesh(figure, paint, COUNT), shade = new InstancedMesh(figure, unseen, COUNT);
    shown.frustumCulled = shade.frustumCulled = false;
    shade.castShadow = true;
    // Tints the white shirt; the rest is dark enough to keep its own colour from afar.
    const at = new Matrix4(), turn = new Quaternion(), euler = new Euler(), spot = new Vector3(), one = new Vector3(1, 1, 1), color = new Color();
    const draw = (rivals: readonly Rival[], camera: Camera) => {
      let n = 0;
      rivals.forEach((r, i) => {
        placeAt(at, r, turn, euler, spot, one);
        shade.setMatrixAt(i, at);
        if (seen(camera, r, near) !== "plain") return;
        shown.setColorAt(n, color.set(r.color));
        shown.setMatrixAt(n++, at);
      });
      shown.count = n;
      shown.visible = n > 0;
      shade.visible = shadow && rivals.length > 0;
      for (const mesh of [shown, shade]) mesh.instanceMatrix.needsUpdate = true;
      if (shown.instanceColor) shown.instanceColor.needsUpdate = true;
    };
    return { shown, shade, draw, all: [figure, paint, unseen, shown, shade] };
  }, [near, shadow]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(ride.rivals, camera));
  return <><primitive object={m.shown} /><primitive object={m.shade} /></>;
}

/** One mesh for a whole part of the bicycle, paint and metal together, for all rivals. */
function part(model: Group, name: string) {
  const baked = bake(model, name), geometry = mergeGeometries(baked.meshes.map((m) => m.geometry));
  baked.all.forEach((d) => d.dispose());
  return geometry;
}

function Fine({ ride, near }: { ride: RideRef; near: number }) {
  const model = useModel("/models/bike.glb");
  const m = useMemo(() => {
    const source = model.clone(true), pivot = (name: string) => {
      const node = source.getObjectByName(name);
      if (!node) throw new Error(`bike model has no "${name}"`);
      return node;
    };
    source.updateMatrixWorld(true);
    const spot = (name: string) => new Vector3().setFromMatrixPosition(pivot(name).matrixWorld);
    const forkAt = pivot("fork").matrixWorld.clone(), crankAt = pivot("crank").matrixWorld.clone(), rearAt = spot("wheel_rear");
    const wheelTurn = new Matrix4().extractRotation(pivot("wheel_front").matrixWorld), frontIn = forkAt.clone().invert().multiply(pivot("wheel_front").matrixWorld);
    pivot("wheel_front").removeFromParent();
    const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }), geometries = ["frame", "fork", "wheel_rear", "crank"].map((n) => part(source, n)), limbs = limbParts(0xffffff);
    const many = (g: Parameters<typeof mergeGeometries>[0][number], n: number) => {
      const mesh = new InstancedMesh(g, paint, n);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      return mesh;
    };
    const [frame, fork, wheels, cranks] = geometries.map((g, i) => many(g, i === 2 ? COUNT * 2 : COUNT));
    const arms = (Object.keys(limbs) as (keyof typeof limbs)[]).map((name) => ({ name, mesh: many(limbs[name], COUNT * 2) })), bodies = RIDERS.map((r) => many(torso(r.color), 1));
    const sleeves = arms.find((a) => a.name === "sleeve")!.mesh, color = new Color();
    const meshes = [frame, fork, wheels, cranks, ...arms.map((a) => a.mesh), ...bodies], frameAt = pivot("frame").matrixWorld.clone();
    const base = new Matrix4(), at = new Matrix4(), local = new Matrix4(), turn = new Quaternion(), euler = new Euler(), pos = new Vector3(), one = new Vector3(1, 1, 1), gone = [0, 0, 0], pose = riderPose();
    const draw = (rivals: readonly Rival[], camera: Camera, dt: number) => {
      let n = 0;
      bodies.forEach((b) => (b.visible = false));
      rivals.forEach((r, who) => {
        const { bike } = r.ride, steer = bike.steer * STEER;
        gone[who] += (bike.v * dt) / WHEEL_RADIUS;
        if (seen(camera, r, near) !== "full") return;
        // Only those in view are drawn, packed together.
        const i = n++;
        placeAt(base, r, turn, euler, pos, one);
        frame.setMatrixAt(i, at.copy(base).multiply(frameAt));
        fork.setMatrixAt(i, at.copy(base).multiply(forkAt).multiply(local.makeRotationY(steer)));
        wheels.setMatrixAt(i * 2, at.multiply(frontIn).multiply(local.makeRotationX(gone[who])));
        wheels.setMatrixAt(i * 2 + 1, at.copy(base).multiply(local.makeTranslation(rearAt.x, rearAt.y, rearAt.z)).multiply(wheelTurn).multiply(local.makeRotationX(gone[who])));
        cranks.setMatrixAt(i, at.copy(base).multiply(crankAt).multiply(local.makeRotationX(bike.crank)));
        const { upper, sides } = pose(bike.crank, bike.v, true, steer);
        bodies[who].visible = true;
        for (const k of [0, 1]) sleeves.setColorAt(i * 2 + k, color.set(r.color));
        bodies[who].setMatrixAt(0, at.copy(base).multiply(upper.matrix));
        for (const { name, mesh } of arms) sides.forEach((s, k) => mesh.setMatrixAt(i * 2 + k, at.copy(base).multiply(s[name].matrix)));
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      if (sleeves.instanceColor) sleeves.instanceColor.needsUpdate = true;
      for (const mesh of [frame, fork, cranks]) mesh.count = n;
      for (const mesh of [wheels, ...arms.map((a) => a.mesh)]) mesh.count = 2 * n;
      for (const mesh of [frame, fork, cranks, wheels, ...arms.map((a) => a.mesh)]) mesh.visible = n > 0;
    };
    return { meshes, draw, all: [paint, ...meshes.map((x) => x.geometry), ...meshes] };
  }, [model, near]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }, dt) => m.draw(ride.rivals, camera, Math.min(dt, 1 / 30)));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

export function Rivals({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const near = NEAR[tier], shadow = tier === "high";
  return (
    <ModelBoundary standIn={<Plain ride={ride} near={0} shadow={shadow} />}>
      <Fine ride={ride} near={near} />
      <Plain ride={ride} near={near} shadow={shadow} />
    </ModelBoundary>
  );
}
