"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { WATER_LEVEL } from "@/world/workshop/island";
import { MILL } from "@/world/workshop/mill";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake } from "../instances";
import { ModelBoundary } from "../ModelBoundary";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";

const FETCH = 150, SHOW = 120, DROPS = 26;
const CREAM = 0xefe3c8, WOOD = 0xc08c50, PATINA = 0x5f9f8c, GREEN = 0x2f7d5b;

function Detailed({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion(), model = useModel("/models/water-mill.glb");
  const m = useMemo(() => {
    const house = bake(model, "mill"), wheel = bake(model, "wheel"), at = new Matrix4();
    house.put(0, new Matrix4());
    const bead = new SphereGeometry(0.09, 5, 4), water = new MeshStandardMaterial({ color: 0xdff4f8, roughness: 0.2 }), drops = new InstancedMesh(bead, water, DROPS);
    for (const mesh of [...wheel.meshes, drops]) mesh.frustumCulled = false;
    const run = (time: number) => {
      wheel.put(0, at.makeRotationX(time * 0.55).setPosition(MILL.wheel.x, MILL.wheel.y, 0));
      // Water runs off the paddles as they come up behind.
      for (let i = 0; i < DROPS; i++) {
        const p = (time * 0.8 + i / DROPS) % 1, up = 0.25 + ((i * 7) % 10) / 9, r = MILL.wheel.r - 0.1, y = MILL.wheel.y - r * Math.cos(up) - 2.6 * p * p;
        const scale = y < WATER_LEVEL - ride.layout.mill.y ? 0 : 1 - p * 0.4;
        drops.setMatrixAt(i, at.makeScale(scale, scale * 1.4, scale).setPosition(MILL.wheel.x + (((i * 13) % 17) / 16 - 0.5) * 0.85, y, -r * Math.sin(up)));
      }
      drops.instanceMatrix.needsUpdate = true;
    };
    return { meshes: [...house.meshes, ...wheel.meshes, drops], run, all: [...house.all, ...wheel.all, bead, water, drops] };
  }, [model, ride]);
  useDisposeOnChange(m.all);
  const time = useRef(1);
  useEffect(() => m.run(time.current), [m]);
  useFrame(({ camera }, dt) => {
    const { x, z } = ride.layout.mill;
    if (still || Math.hypot(camera.position.x - x, camera.position.z - z) > SHOW) return;
    m.run((time.current += Math.min(dt, 0.1)));
  });
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

/** For far away and while loading. */
function Simple() {
  const m = useMemo(() => {
    const b = new Batch().box(CREAM, [5.2, 3.3, 4.6], [0, -0.95, 0]).box(WOOD, [4.6, 2.9, 4], [0, 2.1, 0]).box(GREEN, [1, 1.9, 0.1], [0, 1.6, 2.03]);
    b.extrude(PATINA, [[-2.7, 0], [2.7, 0], [0.7, 1.3], [0, 2.7], [-0.7, 1.3]], 5.6, [-2.8, 3.35, 0], [0, Math.PI / 2, 0]);
    b.cylinder(WOOD, [2.3, 2.3, 0.85], [MILL.wheel.x, MILL.wheel.y, 0], [0, 0, Math.PI / 2], 14);
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} />;
}

/** The mill on the lake's edge. */
export function WaterMill({ ride }: { ride: RideRef }) {
  const { x, y, z, turn } = ride.layout.mill, [wanted, setWanted] = useState(false);
  const detailed = useRef<Group>(null), simple = useRef<Group>(null);
  useFrame(({ camera }) => {
    const d = Math.hypot(camera.position.x - x, camera.position.z - z);
    if (d < FETCH && !wanted) setWanted(true);
    if (!detailed.current || !simple.current) return;
    detailed.current.visible = wanted && d < SHOW;
    simple.current.visible = !detailed.current.visible;
  });
  return (
    <group position={[x, y, z]} rotation-y={turn}>
      <group ref={detailed} visible={false}>{wanted && <ModelBoundary standIn={<Simple />}><Detailed ride={ride} /></ModelBoundary>}</group>
      <group ref={simple}><Simple /></group>
    </group>
  );
}
