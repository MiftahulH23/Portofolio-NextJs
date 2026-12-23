"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, CanvasTexture, Euler, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3 } from "three";
import type { PortfolioContent } from "@/content/types";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { stateOf } from "@/world/workshop/games/game";
import { finished, penAt, PIECES, ROWS, SHEET } from "@/world/workshop/blueprint";
import { canvasFonts, useFontsReady } from "../../world/fonts";
import { fit } from "../../world/painters/draw";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake } from "../instances";
import { Machine } from "../Machine";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { signSheet } from "./signs";

type Education = PortfolioContent["education"];
const DRAWING = 14, HOLD = 6;
const GREEN = 0x2f7d5b, CREAM = 0xefe3c8, BRASS = 0xdca63a, WOOD = 0xc08c50, NAVY = 0x27446e, RED = 0xb8432f;
/** The board leans back on its trestle; the sheet's middle on it. */
const LEAN = -0.316, FOOT = [0, 1.37, 1.074] as const, MIDDLE = 2.85;
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** The degree broken in two where that leaves the halves most alike. */
function halves(text: string): [string, string] {
  const words = text.split(" ");
  let best: [string, string] = [text, ""];
  for (let i = 1; i < words.length; i++) {
    const tried: [string, string] = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (Math.max(...tried.map((t) => t.length)) < Math.max(...best.map((t) => t.length))) best = tried;
  }
  return best;
}

/** Every line and letter as small squares in the order the pen makes them, so showing more of them is all it takes to draw. */
function drawing(education: Education, display: string) {
  const density = 150, w = ROWS[0].w * density, cv = document.createElement("canvas");
  cv.width = w;
  cv.height = ROWS.reduce((sum, r) => sum + r.h * density, 0) + 8;
  const g = cv.getContext("2d")!, tops: number[] = [];
  g.fillStyle = "#ffffff";
  g.fillRect(0, cv.height - 8, w, 8);
  g.textBaseline = "middle";
  const [a, b] = halves(education.degree), words = [a, b, education.institution, `${education.duration} · ${education.gpa.toFixed(2)}/${education.gpaMax.toFixed(2)}`];
  let top = 0;
  ROWS.forEach((r, i) => {
    const h = r.h * density;
    g.fillStyle = i === 3 ? "#f6cf6b" : "#f4f8ff";
    fit(g, words[i], w - 12, h * 0.82, i < 2 ? 800 : 700, display);
    g.fillText(words[i], 6, top + h * 0.54);
    tops.push(top);
    top += h;
  });
  const position: number[] = [], uv: number[] = [], ink = 1 - (cv.height - 4) / cv.height;
  for (const { from, to, row } of PIECES) {
    if (row === undefined) {
      const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy) || 1, nx = (-dy / d) * 0.032, ny = (dx / d) * 0.032, ex = (dx / d) * 0.02, ey = (dy / d) * 0.02;
      const p = [[from[0] - nx - ex, from[1] - ny - ey], [to[0] - nx + ex, to[1] - ny + ey], [to[0] + nx + ex, to[1] + ny + ey], [from[0] + nx - ex, from[1] + ny - ey]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        position.push(p[k][0], p[k][1], 0);
        uv.push(0.5, ink);
      }
    } else {
      const { x, y, h, w: wide } = ROWS[row], u = [(from[0] - x) / wide, (to[0] - x) / wide], v = [1 - (tops[row] + h * density) / cv.height, 1 - tops[row] / cv.height];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        position.push(i ? to[0] : from[0], y + (j - 0.5) * h, 0);
        uv.push(u[i], v[j]);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8 }), mesh = new Mesh(geometry, material);
  return { mesh, show: (progress: number) => geometry.setDrawRange(0, finished(PIECES, progress) * 6), all: [geometry, map, material] };
}

const paper = () => signSheet([{
  w: SHEET.w, h: SHEET.h, at: at(0, 0, 0),
  paint(g, w, h) {
    g.fillStyle = "#17416f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.13)";
    for (let i = 0; i <= 41; i++) g.fillRect((i * w) / 41, 0, i % 5 ? 1 : 2, h);
    for (let i = 0; i <= 26; i++) g.fillRect(0, (i * h) / 26, w, i % 5 ? 1 : 2);
    g.strokeStyle = "rgba(255,255,255,.55)";
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 20);
  },
}], 100);

const CAPS = 18, SECONDS = 7;
const chance = (i: number) => Math.abs((Math.sin(i * 91.7) * 43758.5453) % 1);
/** Graduation caps thrown in the air while the show is on. */
function capToss() {
  const b = new Batch().box(NAVY, [0.95, 0.07, 0.95], [0, 0.14, 0]).cylinder(NAVY, [0.34, 0.37, 0.28], [0, 0, 0], undefined, 12).ball(BRASS, 0.07, [0, 0.2, 0], [1, 1, 1], 0);
  b.box(BRASS, [0.48, 0.03, 0.04], [0.24, 0.19, 0]).box(BRASS, [0.05, 0.34, 0.05], [0.49, 0.03, 0]).box(RED, [0.09, 0.14, 0.09], [0.49, -0.2, 0]);
  const geometry = b.build(), material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), mesh = new InstancedMesh(geometry, material, CAPS);
  mesh.frustumCulled = false;
  const m = new Matrix4(), pos = new Vector3(), turn = new Quaternion(), euler = new Euler(), size = new Vector3();
  /** `left` of the show runs from 1 to 0; at 0 nothing is drawn. */
  const play = (left: number) => {
    const done = 1 - left;
    mesh.visible = left > 0;
    for (let i = 0; i < CAPS; i++) {
      const wait = Math.floor(i / 6) * 1.7 + chance(i) * 0.5, p = Math.min(1, Math.max(0, (done * SECONDS - wait) / 3)), high = 6 + chance(i + 40) * 3.5;
      pos.set(((i % 6) - 2.5) * 1.5 + (chance(i + 9) - 0.5) * 2.4 * p, 1 + 4 * high * p * (1 - p), 3 + chance(i + 20) * 1.8);
      turn.setFromEuler(euler.set((chance(i + 3) - 0.5) * 5 * p, p * (4 + i), (chance(i + 6) - 0.5) * 4 * p));
      mesh.setMatrixAt(i, m.compose(pos, turn, size.setScalar(1.15 * Math.min(1, p * 9, (1 - p) * 9))));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, play, all: [geometry, material, mesh] };
}

function Detailed({ ride, education }: { ride: RideRef; education: Education }) {
  const still = usePrefersReducedMotion(), fontsReady = useFontsReady(), model = useModel("/models/drafting-table.glb");
  const m = useMemo(() => {
    const stand = bake(model, "stand"), board = bake(model, "board"), rail = bake(model, "rail"), pen = bake(model, "pen"), sheet = paper(), caps = capToss();
    // Chalky, so low sun does not wash the blue out.
    sheet.material.roughness = 1;
    stand.put(0, new Matrix4());
    board.put(0, new Matrix4());
    const put = (x: number, y: number, lift: number) => {
      rail.put(0, at(x, 0, 0.06));
      pen.put(0, at(x, MIDDLE + y, 0.01 + lift));
    };
    for (const mesh of [...rail.meshes, ...pen.meshes]) mesh.frustumCulled = false;
    return { stand, leaning: [...board.meshes, ...rail.meshes, ...pen.meshes], sheet, caps, put, all: [...stand.all, ...board.all, ...rail.all, ...pen.all, ...sheet.all, ...caps.all] };
  }, [model]);
  useDisposeOnChange(m.all);
  const lines = useMemo(() => {
    if (!fontsReady) return null;
    return drawing(education, canvasFonts().display);
  }, [fontsReady, education]);
  useDisposeOnChange(lines?.all ?? null);
  const time = useRef(DRAWING * 0.35);
  const draw = useMemo(() => (t: number) => {
    const { x, y, down } = penAt(Math.min(1, t / DRAWING)), back = Math.max(0, (t - DRAWING - HOLD + 1.5) / 1.5), home = penAt(0);
    m.put(x + (home.x - x) * back, y + (home.y - y) * back, down && t < DRAWING ? 0 : 0.12);
    lines?.show(t / DRAWING);
  }, [m, lines]);
  // Without motion the finished drawing hangs there.
  useEffect(() => draw(still ? DRAWING : time.current), [draw, still]);
  useFrame(() => {
    m.caps.play(still ? 0 : ride.show.education);
  });
  const playing = useRef(false);
  useFrame((_, dt) => {
    const life = ride.life.education, play = ride.referee.play, game = stateOf(ride.referee, "drawing");
    if (game && play) {
      // Each dot adds its share of the drawing.
      const wanted = (DRAWING * game.done) / play.game.total;
      time.current = still || !playing.current ? wanted : Math.min(wanted, time.current + dt * 4);
      playing.current = true;
      return draw(time.current);
    }
    if (playing.current) {
      // Won or given up, the finished sheet hangs there for a while.
      playing.current = false;
      time.current = DRAWING;
      draw(time.current);
    }
    if (still || !life) return;
    time.current = (time.current + Math.min(dt, 0.1) * life * (ride.show.education ? 4 : 1)) % (DRAWING + HOLD);
    draw(time.current);
  });
  return (
    <>
      {m.stand.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <group position={FOOT} rotation-x={LEAN}>
        {m.leaning.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
        <mesh geometry={m.sheet.geometry} material={m.sheet.material} position={[0, MIDDLE, 0.012]} receiveShadow />
        {lines && <primitive object={lines.mesh} position={[0, MIDDLE, 0.022]} />}
      </group>
      <primitive object={m.caps.mesh} />
    </>
  );
}

function Simple() {
  const m = useMemo(() => {
    const b = new Batch().box(CREAM, [10.2, 0.7, 4.8], [0, 0, 0]);
    for (const x of [-3.4, 3.4]) b.box(GREEN, [0.26, 5.4, 0.3], [x, 3, -0.2], [-0.3, 0, 0]);
    b.from({ at: [...FOOT], turn: [LEAN, 0, 0] }).box(WOOD, [9, 6, 0.3], [0, MIDDLE, -0.15]).box(GREEN, [9, 0.35, 0.12], [0, 0, 0.05]).box(GREEN, [9, 0.35, 0.12], [0, 5.7, 0.05]);
    for (const x of [-4.33, 4.33]) b.box(GREEN, [0.35, 6, 0.12], [x, MIDDLE, 0.05]);
    b.box(0x2a5f94, [SHEET.w, SHEET.h, 0.03], [0, MIDDLE, 0.01]).from({});
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow />;
}

export function DraftingTable({ ride }: { ride: RideRef }) {
  const { content } = useLanguage();
  return (
    <Machine ride={ride} area="education" standIn={<Simple />}>
      <Detailed ride={ride} education={content.education} />
    </Machine>
  );
}
