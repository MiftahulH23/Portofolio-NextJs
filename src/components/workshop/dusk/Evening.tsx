"use client";

import { useEffect, useMemo, useRef } from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, type DirectionalLight, Matrix4, type Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { groundOf } from "@/world/workshop/layout";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { type RideRef, visitor } from "../ride-ref";
import { noiseTexture } from "./look";
import { restShadows } from "./shade";

/** Low, to the south, so shadows fall long. */
const SUN = new Vector3(-38, 27, 82);
const FOG = 0xc88a68;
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

/** What the sky looks like in direction `d`, for the sky itself and for water that mirrors it. */
const SKY = `uniform vec3 sun, haze; uniform sampler2D noise;
      vec3 skyAt(vec3 d){
        float up = max(d.y, 0.0), near = max(dot(normalize(vec3(d.x, d.y * 0.6, d.z)), sun), 0.0);
        vec3 low = mix(haze, vec3(1.7, 0.62, 0.15), pow(near, 3.0)), mid = mix(vec3(0.42, 0.25, 0.33), vec3(1.0, 0.42, 0.2), pow(near, 2.0)), top = vec3(0.045, 0.14, 0.3);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.2, up));
        c = mix(c, top, smoothstep(0.12, 0.7, up));
        vec2 q = d.xz / (up + 0.16);
        float cloud = texture2D(noise, q * vec2(0.035, 0.09)).r * 0.6 + texture2D(noise, q * vec2(0.06, 0.16) + 0.3).g * 0.4;
        cloud = smoothstep(0.5, 0.72, cloud) * smoothstep(0.03, 0.2, up) * 0.75;
        c = mix(c, mix(vec3(0.85, 0.5, 0.45), vec3(2.0, 1.05, 0.5), pow(near, 2.0)), cloud);
        return c + vec3(1.0, 0.55, 0.22) * (pow(near, 40.0) * 0.5);
      }`;
const skyUniforms = () => ({ sun: { value: SUN.clone().normalize() }, noise: { value: noiseTexture() }, haze: { value: new Color(FOG) } });
/** Shallow still water: the sky upside down, with the mud showing through where one looks straight in. The caller disposes it. */
export const stillWater = () => new ShaderMaterial({
  fog: false, uniforms: { ...skyUniforms(), time: { value: 0 } },
  vertexShader: "varying vec3 place; void main(){ place = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0); }",
  fragmentShader: `varying vec3 place; uniform float time; ${SKY}
      void main(){
        vec3 way = place - cameraPosition; float far = length(way); way /= far;
        vec2 ripple = (texture2D(noise, place.xz * 0.11 + vec2(time * 0.008, time * 0.005)).gb - 0.5) * 0.05;
        vec3 back = normalize(vec3(way.x + ripple.x, max(0.015, -way.y), way.z + ripple.y));
        float mirror = 0.3 + 0.7 * pow(1.0 - max(0.0, -way.y), 3.0), stain = texture2D(noise, place.xz * 0.06).r;
        vec3 mud = vec3(0.085, 0.06, 0.038) * (0.7 + stain * 0.6);
        vec3 c = mix(mud, skyAt(back) * 0.82, mirror);
        gl_FragColor = vec4(mix(c, haze, smoothstep(60.0, 520.0, far)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
});

/** Evening sky: a low sun, a warm rim and thin lit clouds. */
function Sky() {
  const ref = useRef<Mesh>(null);
  const m = useMemo(() => {
    const geometry = new SphereGeometry(700, 32, 20);
    const material = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false,
      uniforms: skyUniforms(),
      vertexShader: "varying vec3 way; void main(){ way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 way; ${SKY}
      void main(){
        vec3 d = normalize(way);
        gl_FragColor = vec4(skyAt(d) + vec3(4.0, 2.6, 1.3) * smoothstep(0.9994, 0.9998, dot(d, sun)), 1.0);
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

export function Evening({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const sun = useRef<DirectionalLight>(null), tower = groundOf(ride.layout, "skills");
  useEffect(() => {
    const shadow = sun.current?.shadow;
    if (tier === "high" || !shadow?.map) return;
    // The light version draws no shadows, so a slow device gets this memory back.
    shadow.map.dispose();
    shadow.map = null;
  }, [tier]);
  const frames = useRef(0);
  useFrame(({ scene }) => {
    const { x, y, z, heading } = visitor(ride);
    if (tier === "high" && frames.current++ % 20 === 0) restShadows(scene, { x, z });
    if (sun.current) followSun(sun.current, x + Math.sin(heading) * 14, y, z + Math.cos(heading) * 14);
  });
  return (
    <>
      <fog attach="fog" args={[FOG, 60, 520]} />
      <Sky />
      {/* The lantern tower lights its own yard, where there is power to spare. */}
      {tier === "high" && <pointLight color={0xffa14a} intensity={90} distance={30} decay={2} position={[tower.x + Math.sin(tower.turn) * 5.4, tower.y + 4.5, tower.z + Math.cos(tower.turn) * 5.4]} />}
      <hemisphereLight args={[0xb3bfdc, 0x8a6a4a, 1.9]} />
      <directionalLight
        ref={sun}
        color={0xffa860}
        intensity={7.5}
        castShadow={tier === "high"}
        shadow-mapSize={[SHADOW.size, SHADOW.size]}
        shadow-camera-left={-SHADOW.half}
        shadow-camera-right={SHADOW.half}
        shadow-camera-top={SHADOW.half}
        shadow-camera-bottom={-SHADOW.half}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
        shadow-radius={3}
      />
      {/* Drawn here once, so nothing is downloaded for reflections. */}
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
