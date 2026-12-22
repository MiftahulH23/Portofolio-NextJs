"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/** Stops listening on unmount, because R3F forces a context loss on every canvas it removes. */
export function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((s) => s.gl).domElement;
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas, onLost]);
  return null;
}
