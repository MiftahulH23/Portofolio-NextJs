"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type PerspectiveCamera, Vector3 } from "three";
import { forward } from "@/world/bike";
import { groundHeight } from "@/world/workshop/landscape";
import type { SliceRef } from "./slice-ref";

const CLEARANCE = 1.2;

function easeFov(cam: PerspectiveCamera, fov: number, dt: number) {
  if (Math.abs(cam.fov - fov) <= 0.05) return;
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
  cam.updateProjectionMatrix();
}

/** Follows like the city's camera, plus the height and slope of the road, and never dips into the ground. */
export function FollowCamera({ slice }: { slice: SliceRef }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const want = useRef(new Vector3()), look = useRef(new Vector3()), lookNow = useRef(new Vector3());
  const first = useRef(true);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30);
    const { bike: b, y, pitch } = slice.state;
    const f = forward(b.heading), v = Math.max(0, b.v), back = 6.4 + v * 0.07, ahead = 5 + v * 0.2, rise = -Math.sin(pitch);
    want.current.set(b.x - f.x * back, y + 3 + v * 0.025 - rise * back, b.z - f.z * back);
    look.current.set(b.x + f.x * ahead, y + 1.2 + rise * ahead, b.z + f.z * ahead);
    if (first.current || camera.position.distanceTo(want.current) > 40) {
      camera.position.copy(want.current);
      lookNow.current.copy(look.current);
      first.current = false;
    }
    camera.position.lerp(want.current, 1 - Math.exp(-dt * 5));
    lookNow.current.lerp(look.current, 1 - Math.exp(-dt * 8));
    camera.position.setY(Math.max(camera.position.y, groundHeight(slice.road, camera.position.x, camera.position.z) + CLEARANCE));
    camera.lookAt(lookNow.current);
    easeFov(camera, (size.width < size.height ? 74 : 62) + v * 0.38, dt);
  });
  return null;
}
