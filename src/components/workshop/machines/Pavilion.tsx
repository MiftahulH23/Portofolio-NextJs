"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { MACHINE, WATER_LEVEL } from "@/world/workshop/island";
import { LANTERNS } from "@/world/workshop/lanterns";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { weather } from "../dusk/look";
import { BRASS, CREAM, DARK_WOOD, GREEN, RED, STONE, WOOD } from "../shapes";
import type { RideRef } from "../ride-ref";

const SIDES = 6, DECK = 1.6, WIDE = 8.2, EAVES = 6.6, OUT = 10.4, TOP = 10.9;
/** Where the corner lanterns hang, and the great one under the upper roof. */
const HANG = { r: OUT - 0.5, y: EAVES - 1.75 }, GREAT = { y: TOP + 1.5, wide: 2.5, high: 1.75 };
const corner = (i: number) => (i * Math.PI) / 3;

/** A six-sided open hall on stilts, with a wide lower roof, a small upper one, and swept ends as on a Malay house. */
function hall() {
  const b = new Batch(), spin = Math.PI / 6;
  const hex = (color: number, top: number, bottom: number, high: number, y: number) => b.add(new CylinderGeometry(top, bottom, high, SIDES).rotateY(spin), color, { at: [0, y, 0] });
  hex(DARK_WOOD, WIDE + 0.5, WIDE + 0.5, 0.45, DECK - 0.25);
  hex(WOOD, WIDE + 0.25, WIDE + 0.25, 0.12, DECK + 0.03);
  hex(BRASS, WIDE + 0.58, WIDE + 0.58, 0.12, DECK - 0.5);
  // The roofs get steeper toward the top.
  hex(GREEN, 6.4, OUT, 1.5, EAVES + 0.75);
  hex(GREEN, 3.2, 6.5, 2.6, EAVES + 2.75);
  hex(BRASS, OUT + 0.06, OUT + 0.06, 0.18, EAVES);
  hex(CREAM, 2.9, 3.1, 0.35, TOP - 0.35);
  hex(GREEN, 1.5, 3.7, 1.1, TOP + 3.5);
  hex(GREEN, 0.18, 1.6, 2, TOP + 5);
  hex(BRASS, 3.76, 3.76, 0.14, TOP + 2.95);
  b.cylinder(BRASS, [0.05, 0.16, 2.2], [0, TOP + 7, 0], undefined, 8).ball(BRASS, 0.3, [0, TOP + 6.4, 0]);
  for (let i = 0; i < SIDES; i++) {
    const a = corner(i), next = a + Math.PI / 6;
    b.from({ turn: [0, a, 0] });
    b.cylinder(STONE, [0.6, 0.75, 4], [0, -1.2, WIDE - 0.6], undefined, 8).cylinder(RED, [0.24, 0.28, EAVES - DECK], [0, (EAVES + DECK) / 2, WIDE - 0.7], undefined, 8);
    for (const y of [DECK + 0.5, EAVES - 0.9]) b.cylinder(BRASS, [0.36, 0.36, 0.16], [0, y, WIDE - 0.7], undefined, 8);
    b.cylinder(CREAM, [0.14, 0.14, 3], [0, TOP + 1.4, 2.7], undefined, 6);
    // Swept ends over the corners, and the cord of the lantern below.
    for (const [r, y, s] of [[OUT - 0.4, EAVES, 1], [3.5, TOP + 2.95, 0.6]]) b.extrude(BRASS, [[0, 0], [0.9 * s, 0.25 * s], [1.7 * s, 1.5 * s], [1.05 * s, 0.75 * s], [0, 0.4 * s]], 0.16, [-0.08, y, r], [0, -Math.PI / 2, 0]);
    b.box(DARK_WOOD, [0.08, 0.9, 0.08], [0, EAVES - 0.4, HANG.r]).cylinder(BRASS, [0.2, 0.78, 0.3], [0, HANG.y + 1.05, HANG.r], undefined, 6).cylinder(BRASS, [0.7, 0.3, 0.22], [0, HANG.y - 1, HANG.r], undefined, 6).box(RED, [0.1, 0.8, 0.1], [0, HANG.y - 1.45, HANG.r]);
    // A railing on five sides; the sixth, toward the bridge, is open with steps to the water.
    b.from({ turn: [0, next, 0] });
    const flat = (WIDE - 0.7) * Math.cos(Math.PI / 6), long = WIDE - 0.9;
    for (let k = -3; k <= 3; k++) b.extrude(CREAM, [[-0.42, 0], [0, -0.55], [0.42, 0]], 0.08, [k * 1.05, EAVES - 0.45, flat]);
    b.box(BRASS, [long, 0.16, 0.2], [0, EAVES - 0.38, flat]);
    if (i === 2 || i === 3) continue;
    b.box(WOOD, [long, 0.14, 0.18], [0, DECK + 1.05, flat]).box(WOOD, [long, 0.1, 0.12], [0, DECK + 0.35, flat]);
    for (let k = -4; k <= 4; k++) b.box(k % 2 ? CREAM : GREEN, [0.2, 0.62, 0.08], [k * 0.8, DECK + 0.7, flat]);
  }
  b.from({});
  for (let k = 0; k < 4; k++) b.box(WOOD, [3.2, 0.16, 0.7], [0, DECK - 0.2 - k * 0.55, -(WIDE + 0.2 + k * 0.6)]);
  return b.build();
}

/** A six-sided lantern body, one unit across and high, brightest at the bottom where the flame is; its colour tells whether it is lit. */
function body() {
  const g = new CylinderGeometry(1, 0.78, 2, SIDES), p = g.getAttribute("position");
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => (p.getY(i) < 0 ? [1.25, 1.35, 1.5] : [0.7, 0.45, 0.35])).flat(), 3));
  return g;
}
const DARK = new Color(0x4a3a30), LIT = new Color(0xff8a2c).multiplyScalar(1.9), GLEAM = new Color(0xffa548).multiplyScalar(2.4);
const FLYING = 160;
const chance = (i: number) => Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1);

export function Pavilion({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion(), bright = useRef<number[]>([]);
  const m = useMemo(() => {
    const paint = weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })), house = new Mesh(hall(), paint);
    const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), shape = body(), lamps = new InstancedMesh(shape, glow, LANTERNS.length + 1), color = new Color(), at = new Matrix4(), size = new Vector3(), spot = new Vector3(), none = new Quaternion();
    LANTERNS.forEach((_, i) => lamps.setMatrixAt(i, at.compose(spot.set(Math.sin(corner(i)) * HANG.r, HANG.y, Math.cos(corner(i)) * HANG.r), none, size.set(0.85, 0.9, 0.85))));
    lamps.setMatrixAt(LANTERNS.length, at.compose(spot.set(0, GREAT.y, 0), none, size.set(GREAT.wide, GREAT.high, GREAT.wide)));
    for (let i = 0; i <= LANTERNS.length; i++) lamps.setColorAt(i, DARK);
    lamps.computeBoundingSphere();
    // Their light on the water.
    const disc = new CircleGeometry(1, 40), spots = disc.getAttribute("position");
    disc.setAttribute("color", new Float32BufferAttribute(Array.from({ length: spots.count * 3 }, (_, i) => (Math.floor(i / 3) === 0 ? 1 : 0)), 3));
    disc.rotateX(-Math.PI / 2);
    const shine = new MeshBasicMaterial({ color: 0xff9b3d, vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }), pool = new Mesh(disc, shine);
    pool.position.y = WATER_LEVEL + 0.12;
    pool.scale.setScalar(34);
    pool.renderOrder = 7;
    const flying = new InstancedMesh(shape, new MeshBasicMaterial({ color: new Color(0xff8a2c).multiplyScalar(1.4), vertexColors: true, toneMapped: false, fog: false }), FLYING);
    flying.frustumCulled = false;
    /** `levels` is how bright each lantern is, the great one last; `done` how much of the celebration has passed, or null. */
    const show = (levels: readonly number[], done: number | null, now: number) => {
      levels.forEach((v, i) => lamps.setColorAt(i, color.copy(DARK).lerp(i === LANTERNS.length ? GLEAM : LIT, v)));
      lamps.instanceColor!.needsUpdate = true;
      const sum = levels.reduce((a, b) => a + b, 0) / levels.length, swell = done === null ? 0 : Math.min(1, done * 8, (1 - done) * 3);
      shine.opacity = 0.5 * sum + 0.4 * swell;
      pool.visible = shine.opacity > 0.01;
      flying.visible = done !== null;
      if (done === null) return;
      for (let i = 0; i < FLYING; i++) {
        // They leave one after the other from all over the lake, sway a little and fade away high up.
        const t = Math.min(1, Math.max(0, (done - chance(i) * 0.4) / 0.6)), a = i * 2.4, r = 13 + 27 * Math.sqrt(chance(i + 300)), sway = Math.sin(now * 0.9 + i) * 1.6 * t;
        flying.setMatrixAt(i, at.compose(spot.set(Math.sin(a) * r + sway, WATER_LEVEL + 0.6 + t * (12 + 26 * chance(i + 600)), Math.cos(a) * r), none, size.set(0.62, 0.7, 0.62).multiplyScalar(Math.min(1, 9 * t, 5 * (1 - t)))));
      }
      flying.instanceMatrix.needsUpdate = true;
    };
    return { meshes: [house, lamps, pool, flying], show, all: [paint, house.geometry, glow, shape, lamps, disc, shine, flying.material as MeshBasicMaterial, flying] };
  }, []);
  useDisposeOnChange(m.all);
  useFrame(({ clock }, dt) => {
    const wanted = [...ride.lanterns, ride.lanterns.every(Boolean)];
    bright.current = wanted.map((on, i) => {
      const to = on ? 1 : 0, was = bright.current[i] ?? to;
      return still ? to : was + (to - was) * Math.min(1, dt * 1.5);
    });
    // Without motion the lanterns simply hang over the lake for a while.
    m.show(bright.current, ride.fete > 0 ? (still ? 0.5 : 1 - ride.fete) : null, still ? 0 : clock.elapsedTime);
  });
  return <group position={[MACHINE.x, 0, MACHINE.z]}>{m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}</group>;
}
