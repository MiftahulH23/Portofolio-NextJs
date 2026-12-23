"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { COURSE, type Gate, START_LINE } from "@/world/workshop/race/course";
import { ARCH_POST } from "@/world/workshop/layout";
import { canvasFonts, useFontsReady } from "../../world/fonts";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { weather } from "../dusk/look";
import type { RideRef } from "../ride-ref";

const GREEN = 0x24594a, BRASS = 0xc9973a, DARK = 0x33261f, STONE = 0xb0a48f, CREAM = 0xefe3c8;
/** Half the way between the posts as built; arches on the narrower bridge are squeezed to fit. */
const HALF = 7 + ARCH_POST, HIGH = 5.6, CORDS = [-4.8, -2.4, 0, 2.4, 4.8];
/** The beam bows up toward its middle. */
const bow = (x: number) => HIGH + 0.75 * (1 - (x / HALF) ** 2);

/** Two slim posts, a bowed beam with a carved edge, and crossed ends as on a Malay ridge. */
function frame() {
  const b = new Batch(12), PARTS = 14;
  for (const s of [-1, 1]) {
    b.cylinder(STONE, [0.5, 0.58, 2.2], [s * HALF, -0.75, 0], undefined, 8).cylinder(GREEN, [0.17, 0.23, HIGH + 0.5], [s * HALF, (HIGH + 0.5) / 2 + 0.2, 0], undefined, 10);
    for (const y of [0.55, 2.4, HIGH - 0.35]) b.cylinder(BRASS, [0.27, 0.27, 0.1], [s * HALF, y, 0], undefined, 10);
    // A bracket curls from the post to the beam.
    b.extrude(BRASS, s < 0 ? [[0, 0], [0.12, 0], [0.42, 0.7], [1.25, 1.12], [1.25, 1.24], [0.3, 0.92]] : [[0, 0], [-0.3, 0.92], [-1.25, 1.24], [-1.25, 1.12], [-0.42, 0.7], [-0.12, 0]], 0.09, [s * (HALF - 0.15), HIGH - 1.15, -0.045]);
    // The crossed ends sweep up and out.
    b.extrude(BRASS, s < 0 ? [[0, 0], [0.5, 0], [0.05, 0.6], [-0.35, 1.5], [-0.5, 0.65]] : [[0, 0], [0.5, 0.65], [0.35, 1.5], [-0.05, 0.6], [-0.5, 0]], 0.1, [s * (HALF + 0.05), HIGH + 0.28, -0.05]);
  }
  for (let i = 0; i < PARTS; i++) {
    const x0 = -HALF + (i * 2 * HALF) / PARTS, x1 = x0 + (2 * HALF) / PARTS, y0 = bow(x0), y1 = bow(x1), at: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, 0], long = Math.hypot(x1 - x0, y1 - y0) + 0.03, turn: [number, number, number] = [0, 0, Math.atan2(y1 - y0, x1 - x0)];
    b.box(GREEN, [long, 0.24, 0.3], at, turn).box(BRASS, [long, 0.06, 0.36], [at[0], at[1] + 0.15, 0], turn);
    // Bamboo shoots along the lower edge.
    b.extrude(CREAM, [[-0.2, 0], [0, -0.3], [0.2, 0]], 0.05, [at[0], at[1] - 0.12, -0.025], turn);
  }
  for (const x of CORDS) b.box(DARK, [0.03, 0.55, 0.03], [x, bow(x) - 0.38, 0]).cylinder(BRASS, [0.06, 0.2, 0.12], [x, bow(x) - 0.68, 0], undefined, 8).cylinder(BRASS, [0.17, 0.08, 0.09], [x, bow(x) - 1.4, 0], undefined, 8).box(BRASS, [0.03, 0.24, 0.03], [x, bow(x) - 1.56, 0]);
  return b.build();
}

/** The glowing bodies of the lanterns; their colour comes from the arch they hang in. */
function lights() {
  const b = new Batch(10);
  for (const x of CORDS) b.cylinder(0xffffff, [0.25, 0.3, 0.32], [x, bow(x) - 0.88, 0], undefined, 8).cylinder(0xffffff, [0.3, 0.17, 0.34], [x, bow(x) - 1.2, 0], undefined, 8);
  const g = b.build();
  g.deleteAttribute("color");
  return g;
}

const BOARD = { w: 4.6, h: 1.05 };
/** START and FINISH, painted on one sheet. */
function boards(family: string) {
  const cv = document.createElement("canvas"), W = 1024, H = 234;
  cv.width = W;
  cv.height = H * 2;
  const g = cv.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  ["START", "FINISH"].forEach((word, i) => {
    g.fillStyle = "#1f463b";
    g.fillRect(0, i * H, W, H);
    g.strokeStyle = "#d9ab54";
    g.lineWidth = 9;
    g.strokeRect(16, i * H + 16, W - 32, H - 32);
    g.fillStyle = "#fff0d2";
    g.font = `800 142px ${family}`;
    g.fillText(word, W / 2, i * H + H / 2 + 8);
  });
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffe2b8, emissiveIntensity: 0.5, roughness: 0.6, side: DoubleSide });
  const cut = (i: number) => {
    const plane: BufferGeometry = new PlaneGeometry(BOARD.w, BOARD.h), uv = plane.getAttribute("uv");
    for (let k = 0; k < uv.count; k++) uv.setY(k, 0.5 * (1 - i) + uv.getY(k) * 0.5);
    return plane;
  };
  return { material, faces: [cut(0), cut(1)], map };
}

/** Pale and dark squares across the road, at both ends of the course. */
function checks() {
  const b = new Batch();
  for (let i = 0; i < 24; i++) for (let k = 0; k < 2; k++) b.box((i + k) % 2 ? 0x241c1a : 0xf2e8d2, [0.5, 0.02, 0.5], [(i - 11.5) * 0.5, 0.035, (k - 0.5) * 0.5]);
  return b.build();
}

const placeOf = (g: Gate) => new Matrix4().makeRotationY(Math.atan2(g.dx, g.dz)).setPosition(g.x, g.y, g.z);
const FINISH = COURSE[COURSE.length - 1];
const REST = new Color(0xffa648).multiplyScalar(1.05), NEXT = new Color(0xffc861).multiplyScalar(3.2), LATER = new Color(0xff9a3c).multiplyScalar(0.75), DONE = new Color(0xd9822f).multiplyScalar(0.5);

export function Arches({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const still = usePrefersReducedMotion(), fontsReady = useFontsReady();
  const m = useMemo(() => {
    const paint = weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })), glow = new MeshBasicMaterial({ toneMapped: false }), wood = new InstancedMesh(frame(), paint, COURSE.length), lamps = new InstancedMesh(lights(), glow, COURSE.length);
    const at = new Matrix4(), size = new Vector3(), color = new Color();
    COURSE.forEach((g, i) => {
      at.copy(placeOf(g)).scale(size.set((g.half + ARCH_POST) / HALF, 1, 1));
      wood.setMatrixAt(i, at);
      lamps.setMatrixAt(i, at);
      lamps.setColorAt(i, REST);
    });
    wood.castShadow = true;
    wood.frustumCulled = lamps.frustumCulled = false;
    const lines = new InstancedMesh(checks(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 2);
    [START_LINE, FINISH].forEach((g, i) => lines.setMatrixAt(i, placeOf(g).scale(size.set(i ? 0.86 : 1, 1, 1))));
    lines.receiveShadow = true;
    lines.frustumCulled = false;
    // A tall shaft of light over the arch to ride to now, seen from across the lake.
    const light = new MeshBasicMaterial({ color: 0xffb54d, transparent: true, vertexColors: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false });
    const pillar = new CylinderGeometry(0.5, 1.4, 70, 16, 6, true).translate(0, 35 + HIGH, 0), spots = pillar.getAttribute("position");
    // Fades out toward the sky.
    pillar.setAttribute("color", new Float32BufferAttribute(Array.from({ length: spots.count * 3 }, (_, i) => (1 - (spots.getY(Math.floor(i / 3)) - HIGH) / 70) ** 1.5), 3));
    const shaft = new Mesh(pillar, light);
    /** `next` is -1 outside a race. */
    const show = (next: number, pulse: number) => {
      COURSE.forEach((_, i) => lamps.setColorAt(i, next < 0 ? REST : i === next ? color.copy(NEXT).multiplyScalar(pulse) : i < next ? DONE : LATER));
      lamps.instanceColor!.needsUpdate = true;
      shaft.visible = next >= 0;
      if (next >= 0) shaft.position.set(COURSE[next].x, COURSE[next].y, COURSE[next].z);
    };
    return { meshes: [wood, lamps, lines, shaft], show, all: [paint, glow, light, wood.geometry, lamps.geometry, lines.geometry, shaft.geometry, lines.material as MeshStandardMaterial, wood, lamps, lines] };
  }, []);
  useDisposeOnChange(m.all);
  const signs = useMemo(() => (fontsReady ? boards(canvasFonts().display) : null), [fontsReady]);
  useDisposeOnChange(useMemo(() => signs && [signs.material, signs.map, ...signs.faces], [signs]));
  useFrame(({ clock }) => {
    const { race } = ride, next = race?.phase === "running" ? race.next : race?.phase === "countdown" ? 0 : -1;
    m.show(next, still ? 1 : 1 + 0.25 * Math.sin(clock.elapsedTime * 5));
  });
  return (
    <>
      {m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      {signs && [START_LINE, FINISH].map((g, i) => (
        // Seen by those who ride toward it.
        <mesh key={i} geometry={signs.faces[i]} material={signs.material} position={[g.x - g.dx * 0.2, g.y + bow(0) + 0.75, g.z - g.dz * 0.2]} rotation-y={Math.atan2(-g.dx, -g.dz)} castShadow={tier === "high"} />
      ))}
    </>
  );
}
