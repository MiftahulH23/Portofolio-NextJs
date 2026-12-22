"use client";

import { useMemo } from "react";
import { Matrix4, MeshStandardMaterial } from "three";
import { useLanguage } from "@/context/LanguageContext";
import type { UiStrings } from "@/content/ui";
import type { PortfolioContent } from "@/content/types";
import { type Board, BOARD } from "@/world/workshop/boards";
import { groundHeight } from "@/world/workshop/island";
import { canvasFonts, useFontsReady } from "../world/fonts";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { Batch } from "./Batch";
import { boardSheet, type Measure, paintBoard } from "./board-painter";
import { signSheet } from "./machines/signs";
import type { RideRef } from "./ride-ref";

const GREEN = 0x2f7d5b, BRASS = 0xdca63a, WOOD = 0xc08c50, CREAM = 0xefe3c8;
const DEEP = 0.24, SHARP = { wide: 100, tall: 104 };

const placed = (ride: RideRef, b: Board) => new Matrix4().makeRotationY(b.turn).setPosition(b.x, groundHeight(ride.net, b.x, b.z), b.z);

/** Posts, frame, and a carved crest with crossed horns on each board. */
function carpentry(ride: RideRef) {
  const batch = new Batch();
  for (const b of ride.layout.boards) {
    const { w, h, foot } = BOARD[b.form], top = foot + h, half = w / 2, tone = b.style === "painted" ? GREEN : WOOD;
    batch.from({ at: [b.x, groundHeight(ride.net, b.x, b.z), b.z], turn: [0, b.turn, 0] });
    for (const x of [-half - 0.14, half + 0.14]) batch.box(tone, [0.36, top + 1.6, 0.42], [x, (top - 0.9) / 2, 0]).box(CREAM, [0.7, 1.2, 0.75], [x, 0, 0]).ball(BRASS, 0.24, [x, top + 0.86, 0], [1, 1.3, 1], 1);
    batch.box(WOOD, [w, h, DEEP - 0.02], [0, foot + h / 2, 0]);
    for (const y of [foot - 0.12, top + 0.12]) batch.box(tone, [w, 0.26, 0.36], [0, y, 0]);
    // The crest: a low curve, bamboo shoots along it, and the horns in its middle.
    const crest: [number, number][] = Array.from({ length: 15 }, (_, i) => [(i / 7 - 1) * half, 0.25 + 0.75 * Math.cos(((i / 7 - 1) * Math.PI) / 2) ** 2]);
    batch.extrude(tone, [[half, 0], ...crest.reverse(), [-half, 0]], 0.2, [0, top + 0.2, -0.1]);
    const n = Math.round(w / 0.75);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w * 0.94, y = 0.25 + 0.75 * Math.cos((x / half) * (Math.PI / 2)) ** 2;
      if (Math.abs(x) > 0.5) batch.extrude(BRASS, [[-0.17, 0], [0.17, 0], [0, 0.45]], 0.1, [x, top + 0.14 + y, -0.05]);
    }
    for (const s of [-1, 1]) {
      const horn: [number, number][] = [[-0.35, 0], [-0.1, 0], [0.32, 0.75], [0.4, 1.5], [0.12, 0.85]];
      batch.extrude(BRASS, s > 0 ? horn : horn.map(([x, y]): [number, number] => [-x, y]).reverse(), 0.12, [0, top + 0.95, s * 0.07 - 0.06]);
    }
  }
  return batch.build();
}

/** Both faces of every board of one size, on one sheet. */
function faces(ride: RideRef, form: Board["form"], content: PortfolioContent, ui: UiStrings) {
  const fonts = canvasFonts(), ruler = document.createElement("canvas").getContext("2d")!, { w, h, foot } = BOARD[form];
  const measure: Measure = (text, size, weight, mono) => {
    ruler.font = `${weight} 100px ${mono ? fonts.mono : fonts.display}`;
    return (ruler.measureText(text).width * size) / 100;
  };
  return signSheet(ride.layout.boards.flatMap((b, i) => (b.form !== form ? [] : [b.front, b.back].map((face, side) => {
    const sheet = boardSheet(face, form, content, ui, measure);
    const at = placed(ride, b).multiply(new Matrix4().makeRotationY(side * Math.PI)).multiply(new Matrix4().makeTranslation(0, foot + h / 2, DEEP / 2 + 0.01));
    return { w, h, at, paint: (g: CanvasRenderingContext2D, pw: number, ph: number) => paintBoard(g, pw, ph, sheet, form, b.style, i, fonts) };
  }))), SHARP[form]);
}

/** The eight boards beside the road. */
export function Boards({ ride }: { ride: RideRef }) {
  const { content, ui } = useLanguage(), ready = useFontsReady();
  const frame = useMemo(() => ({ geometry: carpentry(ride), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }) }), [ride]);
  const sheets = useMemo(() => (ready ? (["wide", "tall"] as const).map((form) => faces(ride, form, content, ui)) : null), [ride, content, ui, ready]);
  useDisposeOnChange(useMemo(() => Object.values(frame), [frame]));
  useDisposeOnChange(useMemo(() => sheets?.flatMap((s) => s.all) ?? null, [sheets]));
  return (
    <>
      <mesh geometry={frame.geometry} material={frame.material} castShadow receiveShadow />
      {sheets?.map((s, i) => <mesh key={i} geometry={s.geometry} material={s.material} />)}
    </>
  );
}
