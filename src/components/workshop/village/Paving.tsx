"use client";

import { useMemo } from "react";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/world/random";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import type { RoadNet } from "@/world/workshop/net";
import { PAVEMENT, type Pavement, YARD } from "@/world/workshop/village";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { surface } from "../materials";
import type { RideRef } from "../ride-ref";

const UP = 0.03, DEEP = 0.4;

/** One strip that follows the ground, with edges that reach into it. */
function strip(net: RoadNet, { points }: Pavement): BufferGeometry {
  const position: number[] = [], uv: number[] = [], index: number[] = [], half = PAVEMENT / 2;
  let run = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
    if (i) run += Math.hypot(p.x - a.x, p.z - a.z);
    for (const [side, up, u] of [[half, -DEEP, -0.2], [half, UP, 0], [-half, UP, 1], [-half, -DEEP, 1.2]]) {
      const x = p.x + nx * side, z = p.z + nz * side;
      position.push(x, groundHeight(net, x, z) + up, z);
      uv.push(u, run / PAVEMENT);
    }
    if (i) for (let k = 1; k < 4; k++) {
      const at = i * 4 + k;
      index.push(at - 5, at - 4, at - 1, at - 4, at, at - 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The mosque's yard: a round floor, drawn in rings so that it follows the ground. */
function floor(net: RoadNet, at: { x: number; z: number; turn: number }): BufferGeometry {
  const RINGS = [0, 0.35, 0.7, 1, 1], SIDES = 48, position: number[] = [], uv: number[] = [], index: number[] = [];
  RINGS.forEach((ring, k) => {
    for (let i = 0; i <= SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2, lx = Math.cos(a) * ring, lz = Math.sin(a) * ring, c = Math.cos(at.turn), s = Math.sin(at.turn);
      const x = at.x + (lx * c + lz * s) * YARD, z = at.z + (-lx * s + lz * c) * YARD;
      position.push(x, groundHeight(net, x, z) + (k === RINGS.length - 1 ? -DEEP : UP), z);
      uv.push(0.5 + lx / 2, 0.5 + lz / 2);
      if (k && i) {
        const p = k * (SIDES + 1) + i, q = p - SIDES - 1;
        index.push(q - 1, q, p - 1, q, p, p - 1);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function canvas(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Square slabs between two kerb stones. */
function slabs() {
  const t = canvas(256, (g) => {
    const r = mulberry32(5);
    g.fillStyle = "#7c6b52";
    g.fillRect(0, 0, 256, 256);
    for (const x of [0, 232]) for (let k = 0; k < 4; k++) {
      g.fillStyle = `hsl(36 20% ${70 + r() * 6}%)`;
      g.fillRect(x + 1, k * 64 + 1, 22, 62);
    }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
      g.fillStyle = `hsl(${18 + r() * 12} ${26 + r() * 10}% ${50 + r() * 10}%)`;
      g.fillRect(26 + i * 51.2, ((k * 51.2 + (i % 2) * 25.6) % 256) + 1, 49, 49);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Pale tiles with a border, and an eight-pointed star before the steps. */
const tiles = () => canvas(1024, (g) => {
  const r = mulberry32(9);
  g.fillStyle = "#a99c84";
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 24; i++) for (let k = 0; k < 24; k++) {
    g.fillStyle = `hsl(40 ${18 + r() * 8}% ${74 + r() * 8}%)`;
    g.fillRect(i * 42.7 + 1, k * 42.7 + 1, 40.7, 40.7);
  }
  g.translate(512, 512);
  for (const [radius, width, color] of [[498, 26, "#5b7f6c"], [470, 8, "#b88f4c"]] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.stroke();
  }
  g.translate(0, 395);
  for (const [half, color] of [[50, "#5b7f6c"], [40, "#d9cfb6"], [26, "#b88f4c"]] as const) for (const a of [0, Math.PI / 4]) {
    g.save();
    g.rotate(a);
    g.fillStyle = color;
    g.fillRect(-half, -half, half * 2, half * 2);
    g.restore();
  }
});

/** The pavements and the mosque's yard. */
export function Paving({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const m = useMemo(() => {
    const { net, layout: { village } } = ride, slab = slabs(), tile = tiles();
    const walks = mergeGeometries(village.pavements.map((p) => strip(net, p))), yard = floor(net, village.buildings.find((b) => b.kind === "mosque")!);
    const stone = surface(tier, 0.85, { map: slab }), pale = surface(tier, 0.7, { map: tile }, 0xd8cdbd);
    return { walks, yard, stone, pale, all: [slab, tile, walks, yard, stone, pale] };
  }, [ride, tier]);
  useDisposeOnChange(m.all);
  return (
    <>
      <mesh geometry={m.yard} material={m.pale} receiveShadow />
      <mesh geometry={m.walks} material={m.stone} receiveShadow />
    </>
  );
}
