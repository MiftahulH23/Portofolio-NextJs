"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type Camera, Color, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { TALKERS } from "@/world/workshop/talks";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { canMount, type RideRef } from "../ride-ref";
import { LOOKS } from "./people";

/** The film look of the scene washes colours out; this keeps the gold of the lanterns. */
const GLOW = new Color(1.5, 1.05, 0.5);
const GOLD = 0xffa92e, INK = 0x2b2320, GONE = 70;
/** Under the roof of the tea cart a mark would not be seen. */
const RAISED: Partial<Record<(typeof TALKERS)[number], number>> = { tea: 0.75 };

/** A small speech sign, its tip at the origin, seen from the front. */
function sign() {
  const b = new Batch(), wide = 0.21, high = 0.15, r = 0.06, middle = 0.24, edge: [number, number][] = [];
  for (const [sx, sy, from] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]] as const) for (const a of [0, 30, 60, 90]) {
    const t = ((from + a) * Math.PI) / 180;
    edge.push([sx * (wide - r) + Math.cos(t) * r, middle + sy * (high - r) + Math.sin(t) * r]);
  }
  b.extrude(GOLD, [...edge, [-0.05, middle - high], [0, 0], [0.05, middle - high]], 0.04, [0, 0, -0.02]);
  for (const x of [-0.1, 0, 0.1]) b.box(INK, [0.045, 0.045, 0.01], [x, middle, 0.024]);
  return b.build();
}

/** Over the heads of those who have something to tell, turned to the camera; gone while they talk and during games. */
export function Marks({ ride }: { ride: RideRef }) {
  const m = useMemo(() => {
    const mesh = new InstancedMesh(sign(), new MeshBasicMaterial({ color: GLOW, vertexColors: true, fog: false }), TALKERS.length);
    mesh.frustumCulled = false;
    const people = TALKERS.map((who) => ({ who, v: ride.villagers.find((v) => v.look === who)! }));
    const at = new Matrix4(), up = new Vector3(0, 1, 0), turn = new Quaternion(), spot = new Vector3(), size = new Vector3();
    const draw = (camera: Camera) => {
      let n = 0;
      if (canMount(ride)) for (const { who, v } of people) {
        const dx = camera.position.x - v.x, dz = camera.position.z - v.z, far = Math.hypot(dx, dz);
        if (far > GONE || ride.talk?.who === who) continue;
        // Further off it is drawn larger, so that it is still seen.
        const k = 1 + Math.max(0, far - 8) / 22;
        mesh.setMatrixAt(n++, at.compose(spot.set(v.x, v.y + 2.03 * LOOKS[who].height + 0.12 + (RAISED[who] ?? 0), v.z), turn.setFromAxisAngle(up, Math.atan2(dx, dz)), size.setScalar(k)));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, draw, all: [mesh.geometry, mesh.material as MeshBasicMaterial, mesh] };
  }, [ride]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(camera));
  return <primitive object={m.mesh} />;
}
