"use client";

import { useMemo, useRef } from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, type DirectionalLight, type Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import type { RideRef } from "../ride-ref";
import { noiseTexture } from "./look";

export const DUSK_SUN = new Vector3(-38, 27, 82);
const FOG = 0xc88a68;

/** Evening sky: a low sun, a warm rim and thin lit clouds. */
export function DuskSky() {
  const ref = useRef<Mesh>(null);
  const m = useMemo(() => {
    const geometry = new SphereGeometry(700, 32, 20);
    const material = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: DUSK_SUN.clone().normalize() }, noise: { value: noiseTexture() }, haze: { value: new Color(FOG) } },
      vertexShader: "varying vec3 way; void main(){ way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 way; uniform vec3 sun, haze; uniform sampler2D noise;
      void main(){
        vec3 d = normalize(way);
        float up = max(d.y, 0.0), near = max(dot(normalize(vec3(d.x, d.y * 0.6, d.z)), sun), 0.0);
        vec3 low = mix(haze, vec3(1.7, 0.62, 0.15), pow(near, 3.0)), mid = mix(vec3(0.42, 0.25, 0.33), vec3(1.0, 0.42, 0.2), pow(near, 2.0)), top = vec3(0.045, 0.14, 0.3);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.2, up));
        c = mix(c, top, smoothstep(0.12, 0.7, up));
        vec2 q = d.xz / (up + 0.16);
        float cloud = texture2D(noise, q * vec2(0.035, 0.09)).r * 0.6 + texture2D(noise, q * vec2(0.06, 0.16) + 0.3).g * 0.4;
        cloud = smoothstep(0.5, 0.72, cloud) * smoothstep(0.03, 0.2, up) * 0.75;
        c = mix(c, mix(vec3(0.85, 0.5, 0.45), vec3(2.0, 1.05, 0.5), pow(near, 2.0)), cloud);
        c += vec3(1.0, 0.55, 0.22) * (pow(near, 40.0) * 0.5) + vec3(4.0, 2.6, 1.3) * smoothstep(0.9994, 0.9998, dot(d, sun));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    return { geometry, material };
  }, []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  useFrame(({ camera }) => ref.current?.position.copy(camera.position));
  return <mesh ref={ref} renderOrder={5} geometry={m.geometry} material={m.material} frustumCulled={false} />;
}

export function DuskLight({ tier, shadow, sun }: { ride: RideRef; tier: Tier; shadow: { half: number; size: number }; sun: React.RefObject<DirectionalLight | null> }) {
  return (
    <>
      <fog attach="fog" args={[FOG, 60, 520]} />
      <DuskSky />
      <hemisphereLight args={[0xb3bfdc, 0x8a6a4a, 1.9]} />
      <directionalLight
        ref={sun}
        color={0xffa860}
        intensity={7.5}
        castShadow={tier === "high"}
        shadow-mapSize={[shadow.size, shadow.size]}
        shadow-camera-left={-shadow.half}
        shadow-camera-right={shadow.half}
        shadow-camera-top={shadow.half}
        shadow-camera-bottom={-shadow.half}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
        shadow-radius={3}
      />
      <Environment frames={1} resolution={128} environmentIntensity={0.85}>
        <color attach="background" args={[0x2c3344]} />
        <Lightformer form="rect" color="#ff9a4a" intensity={5} position={[-4, 2, 8]} scale={[9, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#c98264" intensity={1.2} position={[6, 1, -6]} scale={[14, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#6f86ad" intensity={1} position={[0, 8, 0]} scale={[14, 14, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#6a4a34" intensity={0.8} position={[0, -5, 0]} scale={[20, 20, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}
