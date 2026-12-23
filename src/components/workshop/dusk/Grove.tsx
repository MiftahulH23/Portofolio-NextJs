"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type BufferGeometry, type Camera, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, type Material, Matrix4, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import { createLawn, PATCH, patchesNear } from "@/world/workshop/lawn";
import type { ThingKind } from "@/world/workshop/layout";
import { glowTexture } from "../../world/painters/signs";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { chooser, lampsOf } from "../Lamps";
import type { RideRef } from "../ride-ref";
import { ModelBoundary } from "../ModelBoundary";
import { foliage, wind } from "./look";
import { palmSketch } from "./oil-palm";
import { NearPalms } from "./OilPalms";
import { grass, palm, plantSheet, shadeTree, shrub } from "./plants";

/** Nearer than NEAR a tree is drawn leaf by leaf; further than FAR it is lost in the haze. */
const NEAR = { high: 27, low: 21 }, FAR = 330;
/** From here on an oil palm has a third of its leaflets. */
const SKETCH = { high: 21, low: 18 };
const LAWN = { high: 37, low: 28 }, SHARE = { high: 1, low: 0.45 }, ROOM = { high: 16000, low: 3500 };

/** The grass around the camera, on one mesh. New patches grow one per frame, so riding never stutters. */
function createGrass(ride: RideRef, tier: Tier, material: Material) {
  const reach = LAWN[tier], grow = createLawn(ride.net, ride.layout), grown = new Map<string, Float32Array>();
  const mesh = new InstancedMesh(grass(), material, ROOM[tier]), array = mesh.instanceMatrix.array as Float32Array, at = new Matrix4(), size = new Vector3();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const plant = (i: number, j: number) => {
    const tufts = grow(i, j), n = Math.floor(tufts.length * SHARE[tier]), out = new Float32Array(n * 16);
    for (let k = 0; k < n; k++) {
      const t = tufts[k];
      at.makeRotationY(t.turn).scale(size.set(t.size, t.size * t.height, t.size)).setPosition(t.x, t.y, t.z).toArray(out, k * 16);
    }
    return out;
  };
  let shown = "";
  const way = new Vector3();
  return {
    mesh,
    follow(camera: Camera) {
      const { x, z } = camera.position;
      camera.getWorldDirection(way);
      const flat = Math.hypot(way.x, way.z) || 1, seen = patchesNear(x, z, reach).filter(([i, j]) => ((i + 0.5) * PATCH - x) * way.x + ((j + 0.5) * PATCH - z) * way.z > -PATCH * flat);
      const next = seen.find(([i, j]) => !grown.has(`${i},${j}`));
      if (next) grown.set(next.join(), plant(...next));
      const ready = seen.map((p) => p.join()).filter((k) => grown.has(k)), key = ready.join(" ");
      if (key === shown) return;
      shown = key;
      let n = 0;
      for (const k of ready) {
        const part = grown.get(k)!;
        if (n + part.length > array.length) break;
        array.set(part, n);
        n += part.length;
      }
      mesh.count = n / 16;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Trees, palms, shrubs and grass. */
export function Grove({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const still = usePrefersReducedMotion(), closeRef = useRef(0);
  const m = useMemo(() => {
    const { net, layout } = ride, map = plantSheet(), look = { map, vertexColors: true, alphaTest: 0.42, side: DoubleSide }, high = tier === "high";
    const leaves = foliage<Material>(high ? new MeshStandardMaterial({ ...look, roughness: 0.85, envMapIntensity: 0.5 }) : new MeshLambertMaterial({ ...look, color: new Color(1.34, 1.4, 1.62) }), 0, true), blades = foliage(new MeshLambertMaterial({ ...look, color: new Color(1.75, 1.7, 1.6) }), LAWN[tier]);
    const unseen = foliage<Material>(new MeshLambertMaterial({ ...look, colorWrite: false, depthWrite: false }));
    const of = (kind: ThingKind, variant: number, of: number, grow: number) => layout.things.filter((t) => t.kind === kind && t.tint % of === variant)
      .map((t) => new Matrix4().makeRotationY(t.turn).scale(new Vector3(1, 1, 1).multiplyScalar(t.scale * grow)).setPosition(t.x, groundHeight(net, t.x, t.z), t.z));
    const geometries: BufferGeometry[] = [], meshes: InstancedMesh[] = [], shows: ReturnType<typeof chooser>[] = [];
    const plant = (geometry: BufferGeometry, places: Matrix4[], from: number, to: number, shadow: boolean, material = leaves) => {
      if (!places.length) return;
      const mesh = new InstancedMesh(geometry, material, places.length);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = high;
      geometries.push(geometry);
      meshes.push(mesh);
      shows.push(chooser(places, [mesh], from, to, 30));
    };
    const near = NEAR[tier];
    for (let v = 0; v < 2; v++) plant(shadeTree(v, high ? 0.68 : 0.6), of("round", v, 2, 1.25), 0, near, !high);
    // The shade of a tree is thrown by its plain version, which has a fraction of the leaves.
    if (high) plant(shadeTree(0, 0.27), of("round", 0, 1, 1.25), 0, near, true, unseen);
    plant(palm(0, 1), of("pine", 0, 1, 1.05), 0, near, true);
    // The closest oil palms are the 3D model once it is there; their shade is still thrown by these.
    const palms = of("oil", 0, 1, 1), oil = new InstancedMesh(palmSketch(1), leaves, palms.length), plain = palmSketch(0.32), shade = new InstancedMesh(plain, unseen, palms.length);
    oil.frustumCulled = shade.frustumCulled = false;
    oil.castShadow = !high;
    shade.castShadow = high;
    oil.receiveShadow = high;
    geometries.push(oil.geometry, plain);
    meshes.push(oil, shade);
    shows.push(chooser(palms, [shade], 0, high ? 16 : 0, 12));
    const middle = chooser(palms, [oil], 0, SKETCH[tier], 9);
    plant(palmSketch(0.32), palms, SKETCH[tier], FAR, false);
    plant(shadeTree(0, high ? 0.21 : 0.14), of("round", 0, 1, 1.25), near, FAR, false);
    plant(palm(0, 0.5), of("pine", 0, 1, 1.05), near, FAR, false);
    plant(shrub(0), of("bush", 0, 1, 1), 0, high ? 70 : 34, false);
    const lawn = createGrass(ride, tier, blades);
    meshes.push(lawn.mesh);
    return { meshes, shows, middle, palms, lawn, all: [map, leaves, unseen, blades, lawn.mesh.geometry, ...geometries, ...meshes] };
  }, [ride, tier]);
  useDisposeOnChange(m.all);
  useFrame(({ camera, clock }) => {
    if (!still) wind.value = clock.elapsedTime;
    for (const show of m.shows) show(camera);
    m.middle(camera, closeRef.current);
    m.lawn.follow(camera);
  });
  return (
    <>
      {m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <ModelBoundary standIn={null}><NearPalms places={m.palms} tier={tier} reachRef={closeRef} /></ModelBoundary>
    </>
  );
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
