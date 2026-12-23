import { Color, DataTexture, type Material, MeshStandardMaterial, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, ShaderChunk } from "three";
import { mulberry32 } from "@/world/random";

/** Paints that glow at dusk, brighter than white. */
const LIT = new Map<number, [number, number, number]>([
  [0x8fc3d1, [2, 0.74, 0.17]], // window panes
  [0xfff1c9, [9, 4.6, 1.5]], // lamp bulbs
]);
/** Deeper, less candy-like versions of the daylight paints. */
const AGED = new Map<number, number>([
  [0xefe3c8, 0xc9b594], [0xb8432f, 0x7a2f22], [0x2f7d5b, 0x24483a], [0xe0a526, 0x9c742c], [0x2f6fa3, 0x2f4a5c], [0x2f6690, 0x2c4353],
  [0xdca63a, 0xb98a3a], [0xc9973a, 0xa87a34], [0x5f9f8c, 0x3f5f55], [0xc08c50, 0x6f4a2c], [0x8f6238, 0x4b3322], [0xa65a3f, 0x7b4432], [0xb0a48f, 0x8b8272],
]);
/** Shapes and models name their paints as new; this gives how they look on the island. */
export function age(color: Color, from: number) {
  const lit = LIT.get(from);
  if (lit) return color.setRGB(...lit);
  const known = AGED.get(from);
  if (known !== undefined) return color.set(known);
  const grey = color.r * 0.3 + color.g * 0.59 + color.b * 0.11;
  return color.lerp(new Color(grey, grey, grey), 0.35).multiplyScalar(0.66);
}

let noise: DataTexture | null = null;
/** Soft tileable noise in four sizes, one per channel. */
export function noiseTexture() {
  if (noise) return noise;
  const N = 256, rand = mulberry32(5), data = new Uint8Array(N * N * 4), smooth = (t: number) => t * t * (3 - 2 * t);
  [8, 24, 64, 128].forEach((cells, ch) => {
    const grid = Float32Array.from({ length: cells * cells }, rand), at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j);
      data[(y * N + x) * 4 + ch] = 255 * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  });
  noise = new DataTexture(data, N, N);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.magFilter = LinearFilter;
  noise.minFilter = LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

/** Stains, grain and uneven gloss by place in the world, so that flat paint reads as stone, wood and metal. */
export function weather<M extends Material>(material: M, strength = 1): M {
  const rough = material instanceof MeshStandardMaterial;
  material.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: noiseTexture() };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace;")
      .replace("#include <project_vertex>", `#include <project_vertex>
      vec4 place = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      vPlace = (modelMatrix * place).xyz;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vPlace;
      uniform sampler2D uNoise;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      vec3 face = abs(normalize(cross(dFdx(vPlace), dFdy(vPlace))));
      vec2 onFace = face.y > 0.6 ? vPlace.xz : vec2(face.x > face.z ? vPlace.z : vPlace.x, vPlace.y);
      vec4 fine = texture2D(uNoise, onFace * 0.23), wide = ${rough ? "texture2D(uNoise, onFace * 0.031 + 0.37)" : "fine"};
      float grain = fine.b * 0.35 + fine.a * 0.4 + fine.g * 0.25, stain = wide.r * 0.4 + wide.g * 0.6;
      float wear = grain * 0.55 + stain * 0.45;
      diffuseColor.rgb *= mix(1.0, 0.55 + wear * 0.9, ${strength.toFixed(2)});`);
    if (rough) s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (wear - 0.5) * 0.55, 0.12, 1.0);");
  };
  material.customProgramCacheKey = () => `weather${strength}${rough}`;
  return material;
}

export const wind = { value: 0 };
/** Leaves: lit by the way the crown bulges, not by each card, and moved by the wind. With a `reach`, they sink away into the ground before it. */
export function foliage<M extends Material>(material: M, reach = 0, parts = false): M {
  material.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWind;").replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gust = uWind * 1.3 + instanceMatrix[3].x * 0.15 + instanceMatrix[3].z * 0.11;
        float sway = smoothstep(0.0, 7.0, position.y);
        transformed.xz += vec2(sin(gust), cos(gust * 0.8)) * (sway * 0.16) + vec2(sin(gust * 2.7 + position.y * 2.0), cos(gust * 2.3 + position.x * 2.0)) * (min(position.y, 1.0) * 0.035);${reach ? `
        transformed.y *= 1.0 - smoothstep(${(reach * 0.65).toFixed(1)}, ${reach.toFixed(1)}, distance(instanceMatrix[3].xz, cameraPosition.xz));` : ""}
      #endif`);
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
    // Leaves right before the camera thin out, so that a crown never hides the way.
    if (parts) s.fragmentShader = s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (length(vViewPosition) < 2.0 + 2.5 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;`);
  };
  material.customProgramCacheKey = () => `foliage${reach}${parts}`;
  return material;
}
