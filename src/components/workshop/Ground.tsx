"use client";

import { useMemo } from "react";
import { BufferAttribute, CanvasTexture, Color, Float32BufferAttribute, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/world/random";
import type { Tier } from "@/world/store";
import { fieldEdge } from "@/world/workshop/fields";
import { groundHeight, overWater, ROAD_WIDTH_HALF, shoreDistance, smoothstep, WATER_LEVEL } from "@/world/workshop/island";
import type { Layout } from "@/world/workshop/layout";
import type { RoadNet } from "@/world/workshop/net";
import { PAVEMENT, pavementGap, YARD } from "@/world/workshop/village";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { surface, workshopMaterial } from "./materials";
import { ribbon } from "./ribbon";
import { AREA, tiles } from "./tiles";
import type { RideRef } from "./ride-ref";

/** How far the land is lowered under the paving, so the two never flicker through each other. */
const SINK = 0.24, UNDER = 0.16, UNDER_FIELDS = 1;

function terrain(net: RoadNet, { things, reserved, village }: Layout, cell: number) {
  const g = new PlaneGeometry(AREA, AREA, Math.round(AREA / cell), Math.round(AREA / cell)).rotateX(-Math.PI / 2);
  const pos = g.getAttribute("position") as BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const yards = [...reserved.map((r) => ({ ...r, r: r.r - 1 })), ...things.filter((t) => t.kind === "house").map((t) => ({ x: t.x, z: t.z, r: 6.5 }))];
  const c = new Color(), [dry, lush, deep, verge, sand, rock, dirt] = [0x78803a, 0x5d7434, 0x48632c, 0x86734c, 0xb39c72, 0x7d7266, 0x8c7450].map((v) => new Color(v));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundHeight(net, x, z), hit = net.nearest(x, z), away = Math.abs(hit.lateral), shore = shoreDistance(x, z);
    const steep = Math.hypot(groundHeight(net, x + 0.5, z) - y, groundHeight(net, x, z + 0.5) - y) * 2;
    const deck = hit.road === "bridge" && overWater(hit);
    const mosque = village.buildings[0], paved = Math.min(pavementGap(village.pavements, x, z) - PAVEMENT / 2, Math.hypot(x - mosque.x, z - mosque.z) - YARD);
    pos.setY(i, y - Math.max((deck ? 0.5 : SINK) * (1 - smoothstep(4.5, 7.5, away)), UNDER * (1 - smoothstep(0.5, 3.5, paved)), UNDER_FIELDS * smoothstep(0, 3, -fieldEdge(x, z))));
    const patch = 0.5 + 0.5 * Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11);
    const yard = yards.reduce((most, r) => Math.max(most, 1 - smoothstep(r.r - 2, r.r + 2, Math.hypot(x - r.x, z - r.z))), 0);
    c.copy(lush).lerp(dry, patch * 0.55).lerp(deep, smoothstep(0.55, 1, Math.sin(x * 0.05 - z * 0.07) * 0.5 + 0.5) * 0.6);
    c.lerp(dirt, yard * 0.3).lerp(rock, smoothstep(0.42, 0.75, steep) * 0.85).lerp(verge, deck ? 0 : 1 - smoothstep(6, 9.5, away)).lerp(sand, 1 - smoothstep(4, 9, shore));
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  // The sea bed far from the shore is never seen.
  const index = g.getIndex()!, kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (tri.some((k) => pos.getY(k) > WATER_LEVEL - 1.6)) kept.push(...tri);
  }
  g.setIndex(kept);
  return tiles(g, 4);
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
  g.fillStyle = "rgba(214,196,160,.28)";
  for (const x of [0.045, 0.94]) g.fillRect(size * x, 0, size * 0.015, size);
  g.fillRect(size * 0.4925, size * 0.1, size * 0.015, size * 0.42);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}


function roads(net: RoadNet) {
  const edge = ROAD_WIDTH_HALF, onLand = (x: number, z: number) => !overWater(net.nearestOn("bridge", x, z));
  const clearOf = (id: "loop" | "bridge", by: number) => (x: number, z: number) => Math.abs(net.nearestOn(id, x, z).lateral) > by;
  const kerb = (id: "loop" | "bridge", from: number) => {
    const other = clearOf(id === "loop" ? "bridge" : "loop", edge + 0.1);
    return ribbon(net[id], [[from + 0.32, -0.6], [from + 0.32, 0.09], [from, 0.09], [from, -0.6]], (x, z) => other(x, z) && (id === "loop" || onLand(x, z)));
  };
  // The bridge road tucks just under the loop where they meet.
  const side = ribbon(net.bridge, [[edge, -0.02], [-edge, -0.02]], (x, z) => clearOf("loop", 3)(x, z) && onLand(x, z));
  const kerbs = [kerb("loop", edge - 0.05), kerb("loop", -edge - 0.27), kerb("bridge", edge - 0.05), kerb("bridge", -edge - 0.27)];
  return { paving: mergeGeometries([ribbon(net.loop, [[edge, 0], [-edge, 0]]), side]), kerbs: tiles(toCreasedNormals(mergeGeometries(kerbs), 0.5), 3) };
}

export function Ground({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const { net, layout } = ride, cell = tier === "high" ? 3 : 5;
  const land = useMemo(() => terrain(net, layout, cell), [net, layout, cell]);
  const m = useMemo(() => {
    const map = pavingTexture();
    return { ...roads(net), map };
  }, [net]);
  useDisposeOnChange(land);
  const paint = useMemo(() => ({ grass: surface(tier, 0.95, { vertexColors: true }), stone: surface(tier, 0.82, { map: m.map }, 0xa89c92) }), [tier, m]);
  useDisposeOnChange(useMemo(() => [m.paving, m.map, ...m.kerbs], [m]));
  useDisposeOnChange(useMemo(() => Object.values(paint), [paint]));
  return (
    <>
      {land.map((g, i) => <mesh key={i} renderOrder={2} geometry={g} material={paint.grass} receiveShadow />)}
      <mesh renderOrder={1} geometry={m.paving} material={paint.stone} receiveShadow />
      {m.kerbs.map((g, i) => <mesh key={i} geometry={g} material={workshopMaterial("wood")} receiveShadow />)}
    </>
  );
}
