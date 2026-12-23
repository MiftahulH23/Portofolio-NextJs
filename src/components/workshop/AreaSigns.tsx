"use client";

import { useMemo } from "react";
import { type BufferAttribute, CanvasTexture, Matrix4, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLanguage } from "@/context/LanguageContext";
import { pad } from "@/lib/format";
import { hex } from "@/world/palette";
import { groundHeight } from "@/world/workshop/island";
import { AREAS } from "@/world/workshop/net";
import { canvasFonts, useFontsReady } from "../world/fonts";
import { fit } from "../world/painters/draw";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { readable } from "./materials";
import type { RideRef } from "./ride-ref";
import { AREA_COLORS, SIGN } from "./shapes";

const ROWS = AREAS.length, W = 768, H = 320;

/** All names on one sheet, a row per area, so every sign shares one texture. */
function lettering(names: string[], family: string) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H * ROWS;
  const g = cv.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  names.forEach((name, i) => {
    const y = i * H, color = hex(AREA_COLORS[i]);
    g.fillStyle = "#f4ead2";
    g.fillRect(0, y, W, H);
    g.fillStyle = color;
    g.beginPath();
    g.arc(130, y + H / 2, 88, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff5e0";
    fit(g, pad(i + 1), 130, 104, 800, family);
    g.fillText(pad(i + 1), 130, y + H / 2 + 6);
    g.fillStyle = "#2b2320";
    fit(g, name, 480, 124, 800, family);
    g.fillText(name, 490, y + H / 2 + 6);
  });
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, roughness: 0.55, ...readable(map) });
  return { material, dispose: () => (map.dispose(), material.dispose()) };
}

function boards({ net, layout }: RideRef) {
  const faces = layout.things.filter((t) => t.kind === "sign").flatMap((t) =>
    [0, Math.PI].map((back) => {
      const g = new PlaneGeometry(SIGN.width, SIGN.height).translate(0, SIGN.y, SIGN.z).applyMatrix4(new Matrix4().makeRotationY(t.turn + back));
      const uv = g.getAttribute("uv") as BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setY(i, (ROWS - 1 - t.tint + uv.getY(i)) / ROWS);
      return g.translate(t.x, groundHeight(net, t.x, t.z), t.z);
    }));
  return mergeGeometries(faces);
}

/** Names on the painted posts of areas 2 to 6. */
export function AreaSigns({ ride }: { ride: RideRef }) {
  const { ui } = useLanguage();
  const names = ui.world.gates, ready = useFontsReady();
  const text = useMemo(() => (ready ? lettering(AREAS.map((a) => names[a.key]), canvasFonts().display) : null), [ready, names]);
  const geometry = useMemo(() => boards(ride), [ride]);
  useDisposeOnChange(useMemo(() => (text ? [text] : null), [text]));
  useDisposeOnChange(useMemo(() => [geometry], [geometry]));
  return text && <mesh geometry={geometry} material={text.material} />;
}
