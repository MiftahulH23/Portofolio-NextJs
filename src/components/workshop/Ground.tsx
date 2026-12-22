"use client";

import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/world/random";
import { groundHeight, SEA_LEVEL } from "@/world/workshop/landscape";
import { nearestOnRoad, type RoadPath } from "@/world/workshop/road";
import { ROAD_WIDTH_HALF, smoothstep } from "@/world/workshop/terrain";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { workshopMaterial } from "./materials";
import type { SliceRef } from "./slice-ref";

const AREA = { x: 60, z: 42, width: 300, depth: 300, cell: 2.5 };
const TEXTURE_LENGTH = 12;

function terrain(road: RoadPath) {
  const g = new PlaneGeometry(AREA.width, AREA.depth, AREA.width / AREA.cell, AREA.depth / AREA.cell).rotateX(-Math.PI / 2).translate(AREA.x, 0, AREA.z);
  const pos = g.getAttribute("position") as BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new Color(), dry = new Color(0xa3a94f), lush = new Color(0x6b9a48), verge = new Color(0xb3a566), sand = new Color(0xe9d5a3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundHeight(road, x, z), away = Math.abs(nearestOnRoad(road, x, z).lateral);
    // Sits a little under the paving, so the two surfaces never flicker through each other.
    pos.setY(i, y - 0.18 * (1 - smoothstep(4.5, 7, away)));
    const patch = 0.5 + 0.5 * Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11);
    c.copy(lush).lerp(dry, patch * 0.6).lerp(verge, 1 - smoothstep(6, 9.5, away)).lerp(sand, 1 - smoothstep(SEA_LEVEL + 0.1, SEA_LEVEL + 0.8, y));
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Sweeps a cross-section, given as [sideways, up] points from left to right, along the road. */
function ribbon(road: RoadPath, section: [number, number][]) {
  const { samples } = road, n = section.length;
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  samples.forEach(({ pos, s }, i) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    const tx = (b.pos.x - a.pos.x) / (b.s - a.s), tz = (b.pos.z - a.pos.z) / (b.s - a.s);
    section.forEach(([side, up], k) => {
      position.push(pos.x + tz * side, pos.y + up, pos.z - tx * side);
      uv.push(k / (n - 1), s / TEXTURE_LENGTH);
      if (i === 0 || k === 0) return;
      const at = i * n + k;
      index.push(at - n - 1, at - n, at - 1, at - n, at, at - 1);
    });
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function pavingTexture() {
  const size = 1024, rows = 16, columns = 12;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d")!;
  const rand = mulberry32(11);
  g.fillStyle = "#94805c";
  g.fillRect(0, 0, size, size);
  const w = size / columns, h = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < columns; c++) {
      g.fillStyle = `hsl(${36 + rand() * 7} ${30 + rand() * 9}% ${62 + rand() * 9}%)`;
      g.beginPath();
      g.roundRect((c + (r % 2) / 2) * w + 2, r * h + 2, w - 4, h - 4, 7);
      g.fill();
    }
  }
  g.fillStyle = "rgba(208,146,30,.85)";
  for (const x of [0.045, 0.94]) g.fillRect(size * x, 0, size * 0.015, size);
  g.fillRect(size * 0.4925, size * 0.1, size * 0.015, size * 0.42);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function Ground({ slice }: { slice: SliceRef }) {
  const { road } = slice;
  const m = useMemo(() => {
    const edge = ROAD_WIDTH_HALF, map = pavingTexture();
    const kerb = (from: number) => toCreasedNormals(ribbon(road, [[from + 0.32, -0.4], [from + 0.32, 0.09], [from, 0.09], [from, -0.4]]), 0.5);
    return {
      land: terrain(road), paving: ribbon(road, [[edge, 0], [-edge, 0]]), left: kerb(edge - 0.05), right: kerb(-edge - 0.27), map,
      grass: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      stone: new MeshStandardMaterial({ map, roughness: 0.82 }),
    };
  }, [road]);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return (
    <>
      <mesh geometry={m.land} material={m.grass} receiveShadow />
      <mesh renderOrder={1} geometry={m.paving} material={m.stone} receiveShadow />
      <mesh geometry={m.left} material={workshopMaterial("wood")} castShadow receiveShadow />
      <mesh geometry={m.right} material={workshopMaterial("wood")} castShadow receiveShadow />
      <mesh renderOrder={3} position={[AREA.x, SEA_LEVEL, AREA.z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[560, 48]} />
        <meshStandardMaterial color={0x5fa9b8} roughness={0.35} metalness={0.05} />
      </mesh>
    </>
  );
}
