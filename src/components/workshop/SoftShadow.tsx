"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import type { Tier } from "@/world/store";
import { glowTexture } from "../world/painters/signs";
import { type RideRef, stand } from "./ride-ref";

/** Grounds the wheels. On phones it is the only shadow, so it is wider and darker there. */
export function SoftShadow({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const alone = tier === "low";
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    stand(ref.current, ride);
    ref.current.rotation.z = 0;
    // Stays on the ground during a jump.
    ref.current.position.y -= ride.state.air;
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

/** Grounds the walker, as SoftShadow does the bike. */
export function FootShadow({ ride }: { ride: RideRef }) {
  const ref = useRef<Mesh>(null);
  useFrame(() => {
    const { walk } = ride;
    if (!ref.current) return;
    ref.current.visible = walk !== null;
    if (walk) ref.current.position.set(walk.x, walk.y + 0.03, walk.z);
  });
  return (
    <mesh ref={ref} visible={false} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[0.95, 0.95]} />
      <meshBasicMaterial map={glowTexture()} color={0x2b2320} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}
