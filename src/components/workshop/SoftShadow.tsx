"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Tier } from "@/world/store";
import { glowTexture } from "../world/painters/signs";
import { type SliceRef, stand } from "./slice-ref";

/** Grounds the wheels. On phones it is the only shadow, so it is wider and darker there. */
export function SoftShadow({ slice, tier }: { slice: SliceRef; tier: Tier }) {
  const alone = tier === "low";
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    stand(ref.current, slice);
    ref.current.rotation.z = 0;
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={alone ? [1.5, 3.2] : [0.7, 2.7]} />
        <meshBasicMaterial map={glowTexture()} color={0x2b2320} transparent opacity={alone ? 0.6 : 0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}
