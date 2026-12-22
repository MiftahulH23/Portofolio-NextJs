"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { WebGLRenderer } from "three";
import type { Tier } from "@/world/store";

const countWholeFrames = (gl: WebGLRenderer, on: boolean) => {
  gl.info.autoReset = !on;
};

/** Reports once a second. Draw calls and triangles are for the whole frame, shadows included. */
export function Stats({ tier, onReport }: { tier: Tier; onReport: (text: string) => void }) {
  const gl = useThree((s) => s.gl);
  const since = useRef({ frames: 0, seconds: 0 });
  useEffect(() => {
    countWholeFrames(gl, true);
    return () => countWholeFrames(gl, false);
  }, [gl]);
  useFrame((_, dt) => {
    const { calls, triangles } = gl.info.render, t = since.current;
    gl.info.reset();
    t.frames++;
    t.seconds += dt;
    if (t.seconds < 1) return;
    onReport(`${Math.round(t.frames / t.seconds)} fps · ${calls} draw calls · ${Math.round(triangles / 1000)}k triangles · ${tier} · ${gl.getPixelRatio().toFixed(2)}x`);
    since.current = { frames: 0, seconds: 0 };
  }, -2);
  return null;
}
