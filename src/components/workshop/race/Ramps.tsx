"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { rideHeight } from "@/world/workshop/island";
import { RAMP, RAMPS } from "@/world/workshop/ramps";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { weather } from "../dusk/look";
import { setVisible } from "../character/MainFigure";
import { rampsOut, type RideRef } from "../ride-ref";

const WOOD = 0xb98a55, DARK_WOOD = 0x8f6238, GREEN = 0x24594a, BRASS = 0xc9973a, GOLD = 0xffb52e;

/** A wooden kicker: planked deck, closed sides with a brass edge, and arrows painted up it. Its lip is at the origin. */
function kicker() {
  const b = new Batch(), { long, high, half, back } = RAMP, slope = Math.atan(high / long), planks = 13, deck = Math.hypot(long, high);
  const wide = half + 0.25;
  // Side panels, then the deck and its way down.
  for (const s of [-1, 1]) {
    b.extrude(GREEN, [[-long, -0.4], [back, -0.4], [back, 0], [0, high - 0.05], [-long, 0]], 0.1, [s * wide + 0.05, 0, 0], [0, -Math.PI / 2, 0]);
    b.box(BRASS, [0.14, 0.09, deck], [s * wide, high / 2 + 0.02, -long / 2], [-slope, 0, 0]);
    b.box(BRASS, [0.14, 0.09, Math.hypot(back, high)], [s * wide, high / 2 + 0.02, back / 2], [Math.atan(high / back), 0, 0]);
  }
  b.from({ at: [0, high / 2, -long / 2], turn: [-slope, 0, 0] });
  for (let i = 0; i < planks; i++) b.box(i % 3 ? WOOD : DARK_WOOD, [2 * wide, 0.07, deck / planks - 0.03], [0, -0.035, ((i + 0.5) / planks - 0.5) * deck]);
  for (const z of [-1.7, 0, 1.7]) b.extrude(GOLD, [[-0.85, -0.42], [0, 0.3], [0.85, -0.42], [0.85, -0.05], [0, 0.67], [-0.85, -0.05]], 0.015, [0, 0.022, z], [Math.PI / 2, 0, 0]);
  b.from({ at: [0, high / 2, back / 2], turn: [Math.atan(high / back), 0, 0] });
  for (let i = 0; i < 5; i++) b.box(i % 2 ? WOOD : DARK_WOOD, [2 * wide, 0.07, Math.hypot(back, high) / 5 - 0.03], [0, -0.035, ((i + 0.5) / 5 - 0.5) * Math.hypot(back, high)]);
  return b.from({}).build();
}

/** Put out for a race only. */
export function Ramps({ ride }: { ride: RideRef }) {
  const m = useMemo(() => {
    const mesh = new InstancedMesh(kicker(), weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), RAMPS.length);
    const at = new Matrix4(), turn = new Quaternion(), tilt = new Quaternion(), up = new Vector3(0, 1, 0), side = new Vector3(1, 0, 0), size = new Vector3(1, 1, 1);
    RAMPS.forEach((r, i) => {
      const f = { x: Math.sin(r.turn), z: Math.cos(r.turn) }, high = (d: number) => rideHeight(ride.net, r.x + f.x * d, r.z + f.z * d);
      // Lies along the slope of the road.
      const slope = Math.atan((high(RAMP.back) - high(-RAMP.long)) / (RAMP.long + RAMP.back));
      turn.setFromAxisAngle(up, r.turn).multiply(tilt.setFromAxisAngle(side, -slope));
      mesh.setMatrixAt(i, at.compose(new Vector3(r.x, high(0) + 0.02, r.z), turn, size));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return { mesh, all: [mesh.geometry, mesh.material as MeshStandardMaterial, mesh] };
  }, [ride]);
  useDisposeOnChange(m.all);
  useFrame(() => setVisible(m.mesh, rampsOut(ride)));
  return <primitive object={m.mesh} visible={false} />;
}
