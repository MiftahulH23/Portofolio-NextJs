import { type BufferAttribute, type BufferGeometry, CanvasTexture, type Matrix4, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Ctx } from "../../world/painters/draw";
import { readable } from "../materials";

export interface Sign { w: number; h: number; at: Matrix4; paint: (g: Ctx, w: number, h: number) => void }

/** Paints several signs of one machine on a single sheet, so all of them are one draw call. `density` is pixels per metre. */
export function signSheet(signs: readonly Sign[], density = 200) {
  const cv = document.createElement("canvas"), width = (s: Sign) => Math.round(s.w * density), height = (s: Sign) => Math.round(s.h * density);
  cv.width = Math.max(...signs.map(width));
  cv.height = signs.reduce((sum, s) => sum + height(s), 0);
  const g = cv.getContext("2d")!;
  let top = 0;
  const geometry = mergeGeometries(signs.map((s) => {
    const w = width(s), h = height(s), plane: BufferGeometry = new PlaneGeometry(s.w, s.h), uv = plane.getAttribute("uv") as BufferAttribute;
    g.save();
    g.translate(0, top);
    s.paint(g, w, h);
    g.restore();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / cv.width, 1 - (top + (1 - uv.getY(i)) * h) / cv.height);
    top += h;
    return plane.applyMatrix4(s.at);
  }));
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, roughness: 0.6, ...readable(map) });
  return { geometry, material, all: [geometry, map, material] };
}
