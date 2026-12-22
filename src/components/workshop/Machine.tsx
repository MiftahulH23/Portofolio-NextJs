"use client";

import { type ReactNode, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { AREAS, type AreaKey } from "@/world/workshop/net";
import { ModelBoundary } from "./ModelBoundary";
import type { RideRef } from "./ride-ref";

/** Its model is fetched within the first distance and shown within the second; further off the stand-in does. */
const FETCH = 140, SHOW = 110;

/** Puts an area's machine on its ground. `children` load the model, and may suspend or fail. */
export function Machine({ ride, area, standIn, children }: { ride: RideRef; area: AreaKey; standIn: ReactNode; children: ReactNode }) {
  const ground = ride.layout.reserved[AREAS.findIndex((a) => a.key === area) - 1];
  const [wanted, setWanted] = useState(false);
  const detailed = useRef<Group>(null), simple = useRef<Group>(null);
  useFrame(({ camera }) => {
    const d = Math.hypot(camera.position.x - ground.x, camera.position.z - ground.z);
    if (d < FETCH && !wanted) setWanted(true);
    if (!detailed.current || !simple.current) return;
    detailed.current.visible = wanted && d < SHOW;
    simple.current.visible = !detailed.current.visible;
  });
  return (
    <group position={[ground.x, ground.y, ground.z]} rotation-y={ground.turn}>
      <group ref={detailed} visible={false}>{wanted && <ModelBoundary standIn={standIn}>{children}</ModelBoundary>}</group>
      <group ref={simple}>{standIn}</group>
    </group>
  );
}
