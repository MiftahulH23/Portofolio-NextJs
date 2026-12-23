"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { HAND_OVER, PARCELS } from "@/world/workshop/courier/addresses";
import type { Courier } from "@/world/workshop/courier/courier";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { type RideRef, stand } from "../ride-ref";
import { fading } from "./fading";

const PAPER = 0xd9a765, RIBBON = 0xb8432f;
/** Where the parcels stand in the crate behind the saddle, and how large each is: the last one lies on top. */
const CRATE: readonly { at: [number, number, number]; size: [number, number, number] }[] = [
  { at: [-0.085, 1.18, -0.72], size: [0.15, 0.3, 0.13] }, { at: [0.085, 1.16, -0.72], size: [0.15, 0.26, 0.13] },
  { at: [-0.085, 1.15, -0.575], size: [0.15, 0.24, 0.13] }, { at: [0.085, 1.17, -0.575], size: [0.15, 0.28, 0.13] }, { at: [0, 1.4, -0.65], size: [0.26, 0.15, 0.2] },
];
/** The size of a parcel over its address, how high it floats, where the shaft of light above it begins, and seconds it takes to the door. */
const BIG = 1.15, FLOATS = 2.3, FLIES = 0.9, ARC = 3.2, SHAFT = 60, CLEAR = 3.6;

/** One unit wide, tied up with a ribbon. */
function parcel() {
  return new Batch().box(PAPER, [1, 1, 1], [0, 0, 0]).box(RIBBON, [1.02, 1.02, 0.14], [0, 0, 0]).box(RIBBON, [0.14, 1.02, 1.02], [0, 0, 0])
    .box(RIBBON, [0.34, 0.1, 0.16], [0.17, 0.56, 0], [0, 0, 0.35]).box(RIBBON, [0.34, 0.1, 0.16], [-0.17, 0.56, 0], [0, 0, -0.35]).build();
}


/** The addresses still waiting, each a ring of light with its parcel, and the parcels in the crate. */
export function Parcels({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion(), crate = useRef<Group>(null);
  const m = useMemo(() => {
    const box = parcel(), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0xff9a3c, emissiveIntensity: 0.12 });
    const glow = (opacity: number) => new MeshBasicMaterial({ color: new Color(0xffb54d).multiplyScalar(1.6), vertexColors: true, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false });
    // Starts below the ground, so a slope never shows a gap.
    const wall = fading(new CylinderGeometry(HAND_OVER, HAND_OVER, 1.6, 40, 4, true).translate(0, 0.4, 0), -0.4, 1.2, 1.6), pillar = fading(new CylinderGeometry(0.5, 0.9, SHAFT, 12, 6, true).translate(0, CLEAR + SHAFT / 2, 0), CLEAR, CLEAR + SHAFT, 1.5);
    const rings = new InstancedMesh(wall, glow(0.75), PARCELS), shafts = new InstancedMesh(pillar, glow(0.3), PARCELS), floating = new InstancedMesh(box, paint, PARCELS), loaded = new InstancedMesh(box, paint, PARCELS);
    const meshes = [rings, shafts, floating, loaded];
    for (const mesh of meshes) mesh.frustumCulled = false;
    loaded.receiveShadow = true;
    const at = new Matrix4(), turn = new Quaternion(), euler = new Euler(), one = new Vector3(1, 1, 1), size = new Vector3(), spot = new Vector3(), door = new Vector3();
    const none = new Quaternion();
    CRATE.forEach((c, i) => loaded.setMatrixAt(i, at.compose(spot.set(...c.at), none, size.set(...c.size))));
    /** When each parcel was handed over, on this drawing's own clock, and from where. */
    let round: Courier["stops"] | null = null, given: (number | null)[] = [], from: Vector3[] = [];

    const draw = (c: Courier | null, now: number, bike: { x: number; y: number; z: number }, moving: boolean) => {
      const under = c !== null && c.phase !== "over";
      if (!c || c.phase === "plan" || c.stops !== round) [round, given, from] = [c?.stops ?? null, c ? c.done.map(() => null) : [], []];
      let open = 0, boxes = 0;
      c?.stops.forEach((s, i) => {
        if (!c.done[i]) {
          if (!under) return;
          at.makeTranslation(s.x, s.y, s.z);
          rings.setMatrixAt(open, at);
          shafts.setMatrixAt(open++, at);
          turn.setFromEuler(euler.set(0, moving ? now * 1.3 + i : 0.6, 0));
          floating.setMatrixAt(boxes++, at.compose(spot.set(s.x, s.y + FLOATS + (moving ? 0.14 * Math.sin(now * 2 + i) : 0), s.z), turn, size.setScalar(BIG)));
          return;
        }
        if (given[i] == null) {
          given[i] = now;
          from[i] = new Vector3(bike.x, bike.y + 1.3, bike.z);
        }
        // Thrown in an arc to the front door.
        const t = (now - given[i]!) / FLIES;
        if (t >= 1 || !moving) return;
        spot.lerpVectors(from[i], door.set(s.door.x, s.y + 0.4, s.door.z), t);
        spot.y += 4 * ARC * t * (1 - t);
        turn.setFromEuler(euler.set(t * 7, t * 5, 0));
        floating.setMatrixAt(boxes++, at.compose(spot, turn, size.copy(one).multiplyScalar(0.45)));
      });
      rings.count = shafts.count = open;
      floating.count = boxes;
      loaded.count = under ? open : 0;
      for (const mesh of meshes) mesh.visible = mesh.count > 0;
      for (const mesh of [rings, shafts, floating]) mesh.instanceMatrix.needsUpdate = true;
    };
    return { rings, shafts, floating, loaded, draw, all: [box, wall, pillar, paint, rings.material, shafts.material, ...meshes] };
  }, []);
  useDisposeOnChange(m.all);
  useFrame(({ clock }) => {
    if (crate.current) stand(crate.current, ride);
    m.draw(ride.courier, clock.elapsedTime, { x: ride.state.bike.x, y: ride.state.y, z: ride.state.bike.z }, !still);
  });
  return (
    <>
      <primitive object={m.rings} />
      <primitive object={m.shafts} />
      <primitive object={m.floating} />
      <group ref={crate}><primitive object={m.loaded} /></group>
    </>
  );
}
