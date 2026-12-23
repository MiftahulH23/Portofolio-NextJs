"use client";

import { type RefObject, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Euler, InstancedMesh, Matrix4, MeshLambertMaterial, MeshStandardMaterial, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import { from } from "@/world/workshop/village";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { chooser } from "../Lamps";
import { ModelBoundary } from "../ModelBoundary";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { bunch, painted } from "../village/stand-ins";
import { foliage } from "./look";
import { BEHIND, PALM_URL, palmTree, piece, reachOf } from "./oil-palm";

/** Nearer than this an oil palm is the 3D model, leaf by leaf; the grove draws it from there on. */
const PALM_NEAR = { high: 20, low: 11 }, MOST = { high: 3, low: 1 };

/** The palms close by. `reachRef` tells the grove how far they go. */
export function NearPalms({ places, tier, reachRef }: { places: Matrix4[]; tier: Tier; reachRef: RefObject<number> }) {
  const model = useModel(PALM_URL);
  const m = useMemo(() => {
    const look = { vertexColors: true, side: DoubleSide }, material = tier === "high" ? foliage(new MeshStandardMaterial({ ...look, roughness: 0.75, envMapIntensity: 0.5 }), 0, true) : foliage(new MeshLambertMaterial(look), 0, true);
    const geometry = palmTree(model), mesh = new InstancedMesh(geometry, material, places.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = tier === "high";
    return { mesh, show: chooser(places, [mesh], 0, PALM_NEAR[tier], BEHIND), all: [geometry, material, mesh] };
  }, [model, places, tier]);
  useDisposeOnChange(m.all);
  useEffect(() => () => void (reachRef.current = 0), [reachRef]);
  useFrame(({ camera }) => {
    reachRef.current = reachOf(places, camera, PALM_NEAR[tier], MOST[tier]);
    m.show(camera, 0, reachRef.current);
  });
  return <primitive object={m.mesh} />;
}

type P3 = [number, number, number];
const HEAP: P3[] = [...Array.from({ length: 9 }, (_, i): P3 => [Math.cos(i * 0.7) * (0.95 + (i % 2) * 0.2), 0.26, Math.sin(i * 0.7) * (0.95 + (i % 3) * 0.12)]), ...Array.from({ length: 4 }, (_, i): P3 => [Math.cos(i * 1.57 + 0.4) * 0.45, 0.3, Math.sin(i * 1.57 + 0.4) * 0.45]), ...Array.from({ length: 5 }, (_, i): P3 => [Math.cos(i * 1.26) * 0.55, 0.68, Math.sin(i * 1.26) * 0.55]), [0.05, 1.06, 0]];
/** On the bed of the truck, in three layers. */
const LOAD: P3[] = [
  ...[0.38, -0.2, -0.78, -1.36, -1.94].flatMap((z) => [-0.66, 0, 0.66].map((x): P3 => [x, 1.27, z])),
  ...[0.1, -0.5, -1.1, -1.7].flatMap((z) => [-0.36, 0.34].map((x): P3 => [x, 1.68, z])),
  [0, 2.02, -0.3], [0.05, 2.05, -0.95],
];
/** Every bunch that lies still: behind the truck and on it. */
function bunches({ net, layout }: RideRef): Matrix4[] {
  const truck = layout.village.buildings.find((b) => b.kind === "truck")!, heap = from(truck, 0.2, -4), bed = new Matrix4().makeRotationY(truck.turn).setPosition(truck.x, groundHeight(net, truck.x, truck.z), truck.z);
  const lying = (i: number) => new Matrix4().makeRotationFromEuler(new Euler(i * 0.8, i * 2.1, i * 0.5));
  return [
    ...HEAP.map(([x, y, z], i) => lying(i).setPosition(heap.x + x, groundHeight(net, heap.x + x, heap.z + z) + y, heap.z + z)),
    ...LOAD.map(([x, y, z], i) => lying(i + 3).setPosition(new Vector3(x, y, z).applyMatrix4(bed))),
  ];
}

/** Fruit is drawn in fine up to the first distance, plainer up to the second, and left out beyond the last. */
const FRUIT = { high: [7, 13, 85], low: [5, 18, 60] };

function PlainFruit({ places, reach }: { places: Matrix4[]; reach: [number, number] }) {
  const [from, to] = reach;
  const m = useMemo(() => {
    const b = new Batch(5);
    bunch(b, 0);
    const geometry = b.build(), material = painted(), mesh = new InstancedMesh(geometry, material, places.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return { mesh, show: chooser(places, [mesh], from, to, 2), all: [geometry, material, mesh] };
  }, [places, from, to]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.show(camera));
  return <primitive object={m.mesh} />;
}

function FineFruit({ places, tier }: { places: Matrix4[]; tier: Tier }) {
  const model = useModel(PALM_URL);
  const m = useMemo(() => {
    const [close, middle] = FRUIT[tier], material = painted(), shapes = [piece(model, "bunch_fine"), piece(model, "bunch")];
    const meshes = shapes.map((g) => new InstancedMesh(g, material, places.length));
    for (const mesh of meshes) {
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
    }
    meshes[1].castShadow = true;
    const shows = [chooser(places, [meshes[0]], 0, close, 2), chooser(places, [meshes[1]], close, middle, 2)];
    return { meshes, shows, all: [material, ...shapes, ...meshes] };
  }, [model, places, tier]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.shows.forEach((show) => show(camera)));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

/** The harvest: bunches of fruit on the truck and in a heap behind it. */
export function Fruit({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const places = useMemo(() => bunches(ride), [ride]), [, middle, far] = FRUIT[tier];
  return (
    <ModelBoundary standIn={<PlainFruit places={places} reach={[0, far]} />}>
      <FineFruit places={places} tier={tier} />
      <PlainFruit places={places} reach={[middle, far]} />
    </ModelBoundary>
  );
}
