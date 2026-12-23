"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, type Camera, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, type ShaderMaterial, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { BUNDS, type Crop, FIELD, fieldLevel, MUD_DOWN, type Plot, PLOTS, WATER_DOWN } from "@/world/workshop/fields";
import { groundHeight } from "@/world/workshop/island";
import { riceIn } from "@/world/workshop/rice";
import { from } from "@/world/workshop/village";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { stillWater } from "../dusk/Evening";
import { foliage } from "../dusk/look";
import { grass, plantSheet } from "../dusk/plants";
import { surface } from "../materials";
import type { RideRef } from "../ride-ref";
import { bunch, egret, fieldHut, painted, scarecrow } from "./stand-ins";

type P3 = [number, number, number];
const GRASS = new Color(0x5b6a30), EARTH = new Color(0x7d6442), MUD = new Color(0x4a3a28);
/** The banks lean inward by this much, and outward around the whole. */
const LEAN = 0.2, SKIRT = 0.7, UP = 0.02;

/** The bunds as banks of earth, trodden bare along the middle. */
function banks() {
  const position: number[] = [], color: number[] = [];
  const quad = (corners: [P3, Color][]) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[k][0]);
      corners[k][1].toArray(color, color.length);
    }
  };
  const at = (x: number, z: number): P3 => [x, fieldLevel(z) + UP, z];
  const steps = [FIELD.z1, ...PLOTS.filter((_, i) => i % 5 === 0).flatMap((p) => [p.z1, p.z0]), FIELD.z0];
  for (const b of BUNDS) {
    // Those across fill the gaps between those that run toward the sea.
    const runs = b.along === "z" ? steps.slice(1).map((z, i) => ({ x0: b.x0, x1: b.x1, z0: z, z1: steps[i] })) : PLOTS.slice(0, 5).map((p) => ({ x0: p.x0, x1: p.x1, z0: b.z0, z1: b.z1 }));
    for (const { x0, x1, z0, z1 } of runs) for (let k = 0; k < 4; k++) {
      const [a, c] = [k / 4, (k + 1) / 4], [ca, cc] = [a, c].map((t) => (t === 0 || t === 1 ? GRASS : t === 0.5 ? EARTH : GRASS.clone().lerp(EARTH, 0.55)));
      if (b.along === "z") quad([[at(x0 + (x1 - x0) * a, z1), ca], [at(x0 + (x1 - x0) * c, z1), cc], [at(x0 + (x1 - x0) * c, z0), cc], [at(x0 + (x1 - x0) * a, z0), ca]]);
      else quad([[at(x0, z1 + (z0 - z1) * a), ca], [at(x1, z1 + (z0 - z1) * a), ca], [at(x1, z1 + (z0 - z1) * c), cc], [at(x0, z1 + (z0 - z1) * c), cc]]);
    }
  }
  const rim = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }, lean: number, down: number, foot: Color) => {
    const top = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], low = [[x0 + lean, z0 + lean], [x1 - lean, z0 + lean], [x1 - lean, z1 - lean], [x0 + lean, z1 - lean]];
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4, y = (p: number[]) => fieldLevel(p[1]) + UP;
      quad([[[top[i][0], y(top[i]), top[i][1]], GRASS], [[low[i][0], y(top[i]) - down, low[i][1]], foot], [[low[k][0], y(top[k]) - down, low[k][1]], foot], [[top[k][0], y(top[k]), top[k][1]], GRASS]]);
    }
  };
  for (const p of PLOTS) rim(p, LEAN, MUD_DOWN, MUD);
  rim(FIELD, -0.5, SKIRT, GRASS);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("color", new Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

function pools() {
  const position: number[] = [];
  for (const { x0, x1, z0, z1, level } of PLOTS) {
    const y = level - WATER_DOWN;
    position.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  return g;
}

/** The hut stands in the second row beside the path, on posts in the water. */
const path = BUNDS.filter((b) => b.along === "z").reduce((a, b) => (b.x1 - b.x0 > a.x1 - a.x0 ? b : a)), home = PLOTS.filter((p) => p.level === PLOTS[5].level && p.x1 <= path.x0).reduce((a, b) => (b.x1 > a.x1 ? b : a));
const HUT = { x: home.x1 - 1.9, z: home.z1 - 2.4 }, HUT_ROOM = 2.3;

function furniture() {
  const b = new Batch(8);
  fieldHut(b.from({ at: [HUT.x, home.level - MUD_DOWN, HUT.z], turn: [0, Math.PI / 2, 0] }));
  PLOTS.filter((p) => p.crop === "ripe").forEach((p, i) => i % 2 === 0 && scarecrow(b.from({ at: [p.x0 + (p.x1 - p.x0) * 0.4, p.level - MUD_DOWN, p.z0 + 5], turn: [0, 0.3 + i, 0] }), i));
  PLOTS.filter((p) => p.crop === "young").forEach((p, i) => {
    for (let k = 0; k < 2; k++) egret(b.from({ at: [p.x0 + 3 + ((i * 4.7 + k * 1.9) % (p.x1 - p.x0 - 5)), p.level - WATER_DOWN, p.z0 + 2 + ((i * 2.3 + k * 1.3) % 4)], turn: [0, i * 1.7 + k * 0.9, 0] }), k === 1);
  });
  return b.build();
}

const TONE: Record<Crop, Color> = { young: new Color(1.5, 1.9, 0.95), green: new Color(1.25, 1.7, 0.8), ripe: new Color(2.7, 1.95, 0.75) };
const CROPS: Crop[] = ["young", "green", "ripe"], REACH: Record<Tier, number> = { high: 175, low: 95 }, NEAR: Record<Tier, number> = { high: 45, low: 22 }, THIN: Record<Tier, number> = { high: 0.5, low: 0.35 };

/** The rice, a mesh for each age. Plots further off get a thinner crop. */
function rice(tier: Tier) {
  const map = plantSheet(), geometry = grass(), at = new Matrix4(), size = new Vector3();
  const planted = PLOTS.map((p) => {
    const tufts = riceIn(p).filter((t) => Math.hypot(t.x - HUT.x, t.z - HUT.z) > HUT_ROOM), array = new Float32Array(tufts.length * 16);
    tufts.forEach((t, i) => at.makeRotationY(t.turn).scale(size.set(t.size * 0.85, t.size * 1.25, t.size * 0.85)).setPosition(t.x, t.y, t.z).toArray(array, i * 16));
    return { p, array, count: tufts.length };
  });
  const gap = (p: Plot, { x, z }: Vector3) => Math.hypot(Math.max(0, p.x0 - x, x - p.x1), Math.max(0, p.z0 - z, z - p.z1));
  const kinds = CROPS.map((crop) => {
    const own = planted.filter(({ p }) => p.crop === crop), material = foliage(new MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: DoubleSide, color: TONE[crop] })), mesh = new InstancedMesh(geometry, material, own.reduce((n, o) => n + o.count, 0));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return { own, material, mesh, shown: "" };
  });
  const middle = new Vector3(), way = new Vector3();
  const grow = (camera: Camera) => {
    camera.getWorldDirection(way);
    for (const k of kinds) {
      const share = k.own.map(({ p }) => {
        const d = gap(p, camera.position);
        middle.set((p.x0 + p.x1) / 2, p.level, (p.z0 + p.z1) / 2).sub(camera.position);
        return d > REACH[tier] || middle.dot(way) < -10 ? 0 : d < NEAR[tier] ? 1 : THIN[tier];
      });
      const key = share.join();
      if (key === k.shown) continue;
      k.shown = key;
      let n = 0;
      k.own.forEach(({ array, count }, i) => {
        const part = Math.floor(count * share[i]) * 16;
        (k.mesh.instanceMatrix.array as Float32Array).set(array.subarray(0, part), n);
        n += part;
      });
      k.mesh.count = n / 16;
      k.mesh.visible = n > 0;
      k.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return { meshes: kinds.map((k) => k.mesh), grow, all: [map, geometry, ...kinds.flatMap((k) => [k.material, k.mesh])] };
}

/** Bunches of palm fruit on the ground behind the truck. */
function heap({ net, layout }: RideRef) {
  const truck = layout.village.buildings.find((b) => b.kind === "truck")!, b = new Batch(7), middle = from(truck, 0.2, -4);
  const spots: [number, number, number][] = [...Array.from({ length: 9 }, (_, i): [number, number, number] => [Math.cos(i * 0.7) * (0.95 + (i % 2) * 0.2), 0.24, Math.sin(i * 0.7) * (0.95 + (i % 3) * 0.12)]), ...Array.from({ length: 4 }, (_, i): [number, number, number] => [Math.cos(i * 1.57 + 0.4) * 0.45, 0.3, Math.sin(i * 1.57 + 0.4) * 0.45]), ...Array.from({ length: 5 }, (_, i): [number, number, number] => [Math.cos(i * 1.26) * 0.55, 0.66, Math.sin(i * 1.26) * 0.55]), [0.05, 1.02, 0]];
  spots.forEach(([x, y, z], i) => bunch(b.from({ at: [middle.x + x, groundHeight(net, middle.x + x, middle.z + z) + y, middle.z + z], turn: [i * 0.8, i * 2.1, i * 0.5] }), i));
  return b.build();
}

const flow = (water: ShaderMaterial, t: number) => void (water.uniforms.time.value = t);
/** Small things are left out from further away than this. */
const SEEN = 85, SHINES = 190;
function within(mesh: Mesh, camera: Camera, reach: number) {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const { center, radius } = mesh.geometry.boundingSphere!;
  mesh.visible = center.distanceTo(camera.position) < reach + radius;
}

/** The rice fields in the south, and the harvest beside the truck. */
export function Fields({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const still = usePrefersReducedMotion();
  const m = useMemo(() => {
    const earth = surface(tier, 0.95, { vertexColors: true }), paint = painted(), water = stillWater();
    const land = new Mesh(banks(), earth), pool = new Mesh(pools(), water), things = new Mesh(furniture(), paint), fruit = new Mesh(heap(ride), paint);
    for (const mesh of [land, things, fruit]) mesh.receiveShadow = true;
    things.castShadow = fruit.castShadow = true;
    return { water, pool, small: [things, fruit], meshes: [land, pool, things, fruit], all: [earth, paint, water, land.geometry, pool.geometry, things.geometry, fruit.geometry] };
  }, [ride, tier]);
  const crop = useMemo(() => rice(tier), [tier]);
  useDisposeOnChange(m.all);
  useDisposeOnChange(crop.all);
  useFrame(({ camera, clock }) => {
    crop.grow(camera);
    for (const mesh of m.small) within(mesh, camera, SEEN);
    within(m.pool, camera, SHINES);
    if (!still) flow(m.water, clock.elapsedTime);
  });
  return [...m.meshes, ...crop.meshes].map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}
