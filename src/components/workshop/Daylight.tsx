"use client";

import { useEffect, useMemo, useRef } from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, type DirectionalLight, Float32BufferAttribute, type Group, Matrix4, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { smoothstep } from "@/world/workshop/island";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { DuskLight, DUSK_SUN } from "./dusk/DuskSky";
import { DUSK } from "./dusk/look";
import type { RideRef } from "./ride-ref";

const HORIZON = 0xf6e6c9, HAZE = 0xe9dfc9, ZENITH = 0x79b7d6;
/** Low, from the left of the first straight and slightly behind. */
const SUN = DUSK ? DUSK_SUN : new Vector3(46, 52, -26);
const SHADOW = { half: 38, size: 2048 };

const toLight = new Matrix4().lookAt(SUN, new Vector3(), new Vector3(0, 1, 0)).invert(), fromLight = toLight.clone().invert();
const spot = new Vector3();

/** Moves the shadow in whole texels, which keeps its edges from crawling while riding. */
function followSun(light: DirectionalLight, x: number, y: number, z: number) {
  const texel = (SHADOW.half * 2) / SHADOW.size;
  spot.set(x, y, z).applyMatrix4(toLight);
  spot.set(Math.round(spot.x / texel) * texel, Math.round(spot.y / texel) * texel, spot.z).applyMatrix4(fromLight);
  light.target.position.copy(spot);
  light.position.copy(spot).add(SUN);
  light.target.updateMatrixWorld();
}

function skyDome() {
  const g = new SphereGeometry(700, 32, 24), pos = g.getAttribute("position");
  const colors = new Float32Array(pos.count * 3), low = new Color(HORIZON), high = new Color(ZENITH), c = new Color();
  for (let i = 0; i < pos.count; i++) c.copy(low).lerp(high, smoothstep(0.02, 0.55, pos.getY(i) / 700)).toArray(colors, i * 3);
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return g;
}

function clouds() {
  const b = new Batch();
  for (const [x, y, z, s] of [[-150, 78, 260, 1.5], [60, 96, 330, 2], [230, 84, 210, 1.6], [300, 70, 20, 1.3], [-260, 90, 80, 1.8], [-90, 88, -240, 1.6]]) {
    b.from({ at: [x, y, z], scale: s }).ball(0xffffff, 11, [0, 0, 0], [1.5, 0.75, 1]).ball(0xffffff, 8, [13, -1.5, 2], [1.4, 0.7, 1]).ball(0xffffff, 8.5, [-12, -1, -2], [1.4, 0.7, 1]);
  }
  return b.build();
}

export function Daylight({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const sky = useRef<Group>(null), sun = useRef<DirectionalLight>(null);
  const m = useMemo(() => ({ dome: skyDome(), clouds: clouds(), white: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xf3e6d2, emissiveIntensity: 0.45, roughness: 1, fog: false }) }), []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  useEffect(() => {
    const shadow = sun.current?.shadow;
    if (tier === "high" || !shadow?.map) return;
    // The light version draws no shadows, so a slow device gets this memory back.
    shadow.map.dispose();
    shadow.map = null;
  }, [tier]);
  useFrame(({ camera }) => {
    const { bike, y } = ride.state;
    sky.current?.position.set(camera.position.x, 0, camera.position.z);
    if (sun.current) followSun(sun.current, bike.x + Math.sin(bike.heading) * 14, y, bike.z + Math.cos(bike.heading) * 14);
  });
  if (DUSK) return <DuskLight ride={ride} tier={tier} shadow={SHADOW} sun={sun} />;
  return (
    <>
      <fog attach="fog" args={[HAZE, 110, 460]} />
      <group ref={sky}>
        <mesh renderOrder={5} geometry={m.dome}>
          <meshBasicMaterial vertexColors side={BackSide} fog={false} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh renderOrder={4} geometry={m.clouds} material={m.white} />
      </group>
      <hemisphereLight args={[0xcfe6f2, 0xb9a56c, 0.55]} />
      <directionalLight
        ref={sun}
        color={0xffe2b0}
        intensity={3.3}
        castShadow={tier === "high"}
        shadow-mapSize={[SHADOW.size, SHADOW.size]}
        shadow-camera-left={-SHADOW.half}
        shadow-camera-right={SHADOW.half}
        shadow-camera-top={SHADOW.half}
        shadow-camera-bottom={-SHADOW.half}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {/* Drawn here once, so nothing is downloaded for reflections. */}
      <Environment frames={1} resolution={128} environmentIntensity={0.45}>
        <color attach="background" args={[0xb9d3dc]} />
        <Lightformer form="rect" color="#fff0d0" intensity={5} position={[6, 6, -3]} scale={[6, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#ffffff" intensity={1.6} position={[0, 8, 0]} scale={[14, 14, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#f2d9a8" intensity={1} position={[0, -5, 0]} scale={[20, 20, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#7a6a55" intensity={0.6} position={[-8, 1, 3]} scale={[8, 3, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}
