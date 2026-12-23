"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { shoreline, WATER_LEVEL } from "@/world/workshop/island";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { DUSK } from "./dusk/look";

const SIZE = 128, REPEAT = 90;
/** Whole waves per tile, so the ripples repeat without a seam: [across, along, height]. */
const WAVES = [[1, 2, 1], [3, -1, 0.7], [-2, 4, 0.5], [5, 3, 0.3], [-4, 7, 0.2]];

function rippleNormals() {
  const data = new Uint8Array(SIZE * SIZE * 4), turn = (Math.PI * 2) / SIZE;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    let dx = 0, dy = 0;
    for (const [a, b, h] of WAVES) {
      const slope = Math.cos((a * i + b * j) * turn) * h * 0.09;
      dx += slope * a;
      dy += slope * b;
    }
    const l = Math.hypot(dx, dy, 1), at = (j * SIZE + i) * 4;
    data.set([(-dx / l + 1) * 127.5, (-dy / l + 1) * 127.5, (1 / l + 1) * 127.5, 255], at);
  }
  const t = new DataTexture(data, SIZE, SIZE);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(REPEAT, REPEAT);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** A pale line of foam along both shores. */
function foam() {
  const position: number[] = [], index: number[] = [];
  for (const which of ["lake", "island"] as const) {
    const line = shoreline(which, 200), start = position.length / 3, out = which === "lake" ? -1 : 1;
    line.forEach((p, i) => {
      const a = line[(i + 199) % 200], b = line[(i + 1) % 200], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      const wide = 1.1 + 0.5 * Math.sin(i * 0.9) + 0.3 * Math.sin(i * 2.3);
      position.push(p.x - nx * out * 0.9, WATER_LEVEL + 0.05, p.z - nz * out * 0.9, p.x + nx * out * wide, WATER_LEVEL + 0.05, p.z + nz * out * wide);
      const k = start + i * 2, n = start + ((i + 1) % 200) * 2;
      index.push(k, k + 1, n, n, k + 1, n + 1);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}

function drift({ offset }: DataTexture, dt: number) {
  offset.set((offset.x + dt * 0.05) % 1, (offset.y + dt * 0.035) % 1);
}

export function Water() {
  const still = usePrefersReducedMotion();
  const m = useMemo(() => {
    const ripples = rippleNormals();
    return { ripples, foam: foam(), water: new MeshStandardMaterial({ color: DUSK ? 0x24414a : 0x4fa3b5, roughness: DUSK ? 0.16 : 0.22, metalness: DUSK ? 0.25 : 0.05, normalMap: ripples }) };
  }, []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  useFrame((_, dt) => {
    if (still) return;
    drift(m.ripples, dt);
  });
  return (
    <>
      <mesh renderOrder={3} position={[0, WATER_LEVEL, 0]} rotation-x={-Math.PI / 2} material={m.water}>
        <circleGeometry args={[640, 48]} />
      </mesh>
      <mesh renderOrder={6} geometry={m.foam}>
        <meshBasicMaterial color={0xfffaec} transparent opacity={DUSK ? 0.18 : 0.55} depthWrite={false} side={2} />
      </mesh>
    </>
  );
}
