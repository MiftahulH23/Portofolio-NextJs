import { Color, MeshLambertMaterial, MeshStandardMaterial, type Texture } from "three";
import type { Tier } from "@/world/store";
import { age, weather } from "./dusk/look";

export type MaterialName = "paint_red" | "paint_cream" | "paint_green" | "paint_mustard" | "paint_blue" | "clear" | "tea" | "brass" | "patina" | "glass" | "lamp" | "steel" | "wood" | "wood_dark" | "tile" | "rubber";

export const PALETTE: Record<MaterialName, { color: number; metalness: number; roughness: number; transparent?: boolean; opacity?: number; depthWrite?: boolean }> = {
  paint_red: { color: 0xb8432f, metalness: 0.1, roughness: 0.38 },
  paint_cream: { color: 0xefe3c8, metalness: 0.05, roughness: 0.45 },
  paint_green: { color: 0x2f7d5b, metalness: 0.1, roughness: 0.42 },
  paint_mustard: { color: 0xe0a526, metalness: 0.1, roughness: 0.42 },
  paint_blue: { color: 0x2f6fa3, metalness: 0.1, roughness: 0.42 },
  clear: { color: 0xdff3f2, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.3, depthWrite: false },
  tea: { color: 0xb4561a, metalness: 0, roughness: 0.2 },
  brass: { color: 0xdca63a, metalness: 0.45, roughness: 0.32 },
  patina: { color: 0x5f9f8c, metalness: 0.2, roughness: 0.5 },
  glass: { color: 0x3f7386, metalness: 0.3, roughness: 0.15 },
  lamp: { color: 0xffdf9e, metalness: 0, roughness: 0.4 },
  steel: { color: 0xb9c0c4, metalness: 0.5, roughness: 0.34 },
  wood: { color: 0xc08c50, metalness: 0, roughness: 0.75 },
  wood_dark: { color: 0x7a5230, metalness: 0, roughness: 0.75 },
  tile: { color: 0x9a4a32, metalness: 0, roughness: 0.7 },
  rubber: { color: 0x3a3331, metalness: 0, roughness: 0.85 },
};

const cache = new Map<string, MeshStandardMaterial>();

/** One shared instance per name; never dispose it. */
export function workshopMaterial(name: string): MeshStandardMaterial {
  const key = Object.hasOwn(PALETTE, name) ? (name as MaterialName) : "paint_cream";
  let material = cache.get(key);
  if (!material) {
    cache.set(key, (material = weather(new MeshStandardMaterial({ name: key, ...PALETTE[key] }), 0.8)));
    // Windows and lamps are lit from inside.
    if (key === "glass") material.color.setRGB(1.9, 0.72, 0.17);
    else if (key === "lamp") material.color.setRGB(9, 4.4, 1.4);
    else age(material.color, PALETTE[key].color);
  }
  return material;
}

/** A little light of its own, so that lettering can be read on the side away from the sun. */
export const readable = (map: Texture) => ({ emissiveMap: map, emissive: 0xffe2b8, emissiveIntensity: 0.3 });

/** Makes up for the light from the sky, which the cheaper surfaces don't receive. */
const SKYLIGHT = new Color(1.34, 1.4, 1.62);

/** For the large painted surfaces. Slower devices get a cheaper kind without reflections; the caller disposes it. */
export function surface(tier: Tier, roughness: number, look: { vertexColors?: boolean; map?: Texture }, tint = 0xffffff) {
  const color = new Color(tint);
  return weather(tier === "high" ? new MeshStandardMaterial({ ...look, roughness, color }) : new MeshLambertMaterial({ ...look, color: color.multiply(SKYLIGHT) }));
}
