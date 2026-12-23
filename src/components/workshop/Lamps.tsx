"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type Camera, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { bake } from "./instances";
import { ModelBoundary } from "./ModelBoundary";
import type { RideRef } from "./ride-ref";
import { DRAW } from "./shapes";
import { useModel } from "./useModel";

/** Nearer than this a lamp is the 3D model. */
const NEAR = 31, BEHIND = 12;

export const lampsOf = ({ net, layout }: RideRef) => layout.things.filter((t) => t.kind === "lamp").map((t) => new Matrix4().makeRotationY(t.turn).setPosition(t.x, groundHeight(net, t.x, t.z), t.z));

/** Shows the lamps between two distances from the camera, leaving out those behind it. */
export function chooser(places: Matrix4[], meshes: InstancedMesh[], from: number, to: number, behind = BEHIND) {
  const way = new Vector3(), at = new Vector3();
  return (camera: Camera, nearest = from, furthest = to) => {
    camera.getWorldDirection(way);
    let n = 0;
    for (const place of places) {
      const d = at.setFromMatrixPosition(place).sub(camera.position).length();
      if (d < nearest || d >= furthest || at.dot(way) < -behind) continue;
      for (const mesh of meshes) mesh.setMatrixAt(n, place);
      n++;
    }
    for (const mesh of meshes) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

function Plain({ places, from = 0, to = Infinity }: { places: Matrix4[]; from?: number; to?: number }) {
  const m = useMemo(() => {
    const b = new Batch(6);
    DRAW.lamp(b, 0, false);
    const geometry = b.build(), material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), mesh = new InstancedMesh(geometry, material, places.length);
    mesh.frustumCulled = false;
    return { mesh, show: chooser(places, [mesh], from, to), all: [geometry, material, mesh] };
  }, [places, from, to]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.show(camera));
  return <primitive object={m.mesh} />;
}

function Fine({ places }: { places: Matrix4[] }) {
  const model = useModel("/models/street-lamp.glb");
  const m = useMemo(() => {
    const lamp = bake(model, "lamp", places.length);
    for (const mesh of lamp.meshes) mesh.frustumCulled = false;
    return { ...lamp, show: chooser(places, lamp.meshes, 0, NEAR) };
  }, [model, places]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.show(camera));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

/** The street lamps, each kind drawn all at once. Slower devices get the plain ones only. */
export function Lamps({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const places = useMemo(() => lampsOf(ride), [ride]);
  if (tier === "low") return <Plain places={places} />;
  return (
    <>
      <ModelBoundary standIn={<Plain places={places} to={NEAR} />}><Fine places={places} /></ModelBoundary>
      <Plain places={places} from={NEAR} />
    </>
  );
}
