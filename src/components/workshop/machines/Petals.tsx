"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CircleGeometry, Color, DoubleSide, Euler, type Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { AreaKey } from "@/world/workshop/net";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import type { RideRef } from "../ride-ref";

/** Jasmine, rose and marigold: the petals strewn at a Malay welcome. */
const COLORS = [0xfff5e0, 0xd8432f, 0xf0b429];
const EACH = 34;
const chance = (i: number) => (Math.sin(i * 127.1) * 43758.5453) % 1;

/** Petals thrown up from each of these spots while the area's show is on, falling to the ground. */
export function Petals({ ride, area, from }: { ride: RideRef; area: AreaKey; from: readonly [number, number, number][] }) {
  const m = useMemo(() => {
    const petal = new CircleGeometry(0.13, 6).scale(1, 1.6, 1), material = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.7 });
    const mesh = new InstancedMesh(petal, material, from.length * EACH);
    mesh.frustumCulled = false;
    const pos = new Vector3(), turn = new Quaternion(), euler = new Euler(), size = new Vector3(), at = new Matrix4();
    for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, new Color(COLORS[Math.floor(i / from.length) % COLORS.length]));
    const play = (done: number) => {
      for (let i = 0; i < mesh.count; i++) {
        const [x, y, z] = from[i % from.length], a = chance(i) * 6.283 * 2, out = 0.7 + Math.abs(chance(i + 0.5)) * 1.1;
        const t = Math.min(1, Math.max(0, done * 1.45 - Math.abs(chance(i + 0.25)) * 0.45)) * 5;
        // Thrown up, then drifting down slowly as petals do.
        pos.set(x + Math.sin(a) * out * t * 0.75, Math.max(0.05, y + 3.4 * t - 1.05 * t * t * (y > 4 ? 1.15 : 1)), z + Math.cos(a) * out * t * 0.75);
        turn.setFromEuler(euler.set(t * 3 + i, t * 2.2, i));
        mesh.setMatrixAt(i, at.compose(pos, turn, size.setScalar(Math.min(1, t * 4, (5 - t) * 3))));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, play, all: [petal, material, mesh] };
  }, [from]);
  useDisposeOnChange(m.all);
  const all = useRef<Group>(null);
  useFrame(() => {
    const left = ride.show[area];
    if (all.current) all.current.visible = left > 0;
    if (left) m.play(1 - left);
  });
  return <group ref={all} visible={false}><primitive object={m.mesh} /></group>;
}
