"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { type Group, type Material, Mesh } from "three";
import { workshopMaterial } from "./materials";

function dress(scene: Group): Group {
  const copy = scene.clone(true);
  copy.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.material = workshopMaterial((o.material as Material).name);
    o.castShadow = o.receiveShadow = true;
  });
  return copy;
}

/** A copy of the model in shared workshop materials. Suspends while loading and throws if it can't load. */
export function useModel(url: string): Group {
  // Draco off (its decoder comes from a CDN), Meshopt on (bundled).
  const { scene } = useGLTF(url, false, true);
  return useMemo(() => dress(scene), [scene]);
}
