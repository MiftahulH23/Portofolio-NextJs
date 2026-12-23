"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type BufferGeometry, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { mulberry32 } from "@/world/random";
import type { Tier } from "@/world/store";
import { groundHeight, shoreDistance } from "@/world/workshop/island";
import type { ThingKind } from "@/world/workshop/layout";
import { glowTexture } from "../../world/painters/signs";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { chooser, lampsOf } from "../Lamps";
import type { RideRef } from "../ride-ref";
import { foliage, wind } from "./look";
import { grass, palm, plantSheet, shadeTree, shrub } from "./plants";

const NEAR = 40, FAR = 330;
/** The trial's lawn: around the lantern tower only. */
const LAWN = 60, TUFTS = 24000;

function lawn({ net, layout }: RideRef) {
  const home = layout.reserved[0], r = mulberry32(8), out: Matrix4[] = [], solid = layout.solids.filter((s) => s.owner !== "fence").flatMap((s) => s.circles).filter((c) => Math.hypot(c.x - home.x, c.z - home.z) < LAWN + 10);
  for (let i = 0; i < TUFTS; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * LAWN, x = home.x + Math.sin(a) * d, z = home.z + Math.cos(a) * d;
    if (Math.abs(net.nearest(x, z).lateral) < 7.2 || shoreDistance(x, z) < 6 || solid.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.2)) continue;
    const bare = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19), trodden = d < home.r + 3;
    if (r() < bare * (trodden ? 0.75 : 0.25)) continue;
    const s = 0.55 + r() * 0.6;
    out.push(new Matrix4().makeRotationY(r() * 6.28).scale(new Vector3(s, s * (trodden ? 0.75 : 1), s)).setPosition(x, groundHeight(net, x, z), z));
  }
  return out;
}

export function Grove({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const still = usePrefersReducedMotion();
  const m = useMemo(() => {
    const { net, layout } = ride, map = plantSheet();
    const leaves = foliage(new MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: DoubleSide, roughness: 0.85, envMapIntensity: 0.5 }));
    const of = (kind: ThingKind, variant: number, of: number, grow: number) => layout.things.filter((t) => t.kind === kind && t.tint % of === variant)
      .map((t) => new Matrix4().makeRotationY(t.turn).scale(new Vector3(1, 1, 1).multiplyScalar(t.scale * grow)).setPosition(t.x, groundHeight(net, t.x, t.z), t.z));
    const geometries: BufferGeometry[] = [], meshes: InstancedMesh[] = [], shows: ReturnType<typeof chooser>[] = [];
    const plant = (geometry: BufferGeometry, places: Matrix4[], from: number, to: number, shadow: boolean) => {
      if (!places.length) return;
      const mesh = new InstancedMesh(geometry, leaves, places.length);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      geometries.push(geometry);
      meshes.push(mesh);
      shows.push(chooser(places, [mesh], from, to, 30));
    };
    for (let v = 0; v < 3; v++) plant(shadeTree(v, 1), of("round", v, 3, 1.25), 0, NEAR, true);
    for (let v = 0; v < 2; v++) plant(palm(v, 1), of("pine", v, 2, 1.05), 0, NEAR, true);
    plant(shadeTree(0, 0.3), of("round", 0, 1, 1.25), NEAR, FAR, false);
    plant(palm(0, 0.5), of("pine", 0, 1, 1.05), NEAR, FAR, false);
    for (let v = 0; v < 2; v++) plant(shrub(v), of("bush", v, 2, 1), 0, 70, tier === "high");
    const places = lawn(ride), blades = new InstancedMesh(grass(), leaves, places.length);
    places.forEach((p, i) => blades.setMatrixAt(i, p));
    blades.receiveShadow = true;
    blades.count = tier === "high" ? places.length : Math.floor(places.length / 3);
    meshes.push(blades);
    return { meshes, shows, all: [map, leaves, blades.geometry, ...geometries, ...meshes] };
  }, [ride, tier]);
  useDisposeOnChange(m.all);
  useFrame(({ camera, clock }) => {
    if (!still) wind.value = clock.elapsedTime;
    for (const show of m.shows) show(camera);
  });
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

/** The light the street lamps throw: a halo at the bulb and a warm pool on the ground. */
export function LampGlow({ ride }: { ride: RideRef }) {
  const m = useMemo(() => {
    const places = lampsOf(ride), look = { map: glowTexture(), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false };
    const pools = new InstancedMesh(new PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...look, color: 0xff9a3c, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }), places.length);
    const halos = new InstancedMesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ ...look, color: 0xffb765, opacity: 0.65 }), places.length);
    const bulbs = places.map((p) => new Vector3(0, 4.8, 1.5).applyMatrix4(p)), at = new Matrix4();
    bulbs.forEach((b, i) => pools.setMatrixAt(i, at.makeTranslation(b.x, groundHeight(ride.net, b.x, b.z) + 0.22, b.z)));
    halos.frustumCulled = false;
    const face = (q: Parameters<Matrix4["makeRotationFromQuaternion"]>[0]) => {
      bulbs.forEach((b, i) => halos.setMatrixAt(i, at.makeRotationFromQuaternion(q).setPosition(b)));
      halos.instanceMatrix.needsUpdate = true;
    };
    return { pools, halos, face, all: [pools, halos, pools.geometry, halos.geometry, pools.material as MeshBasicMaterial, halos.material as MeshBasicMaterial] };
  }, [ride]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.face(camera.quaternion));
  return <><primitive object={m.pools} /><primitive object={m.halos} /></>;
}
