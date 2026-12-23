"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type BufferAttribute, type BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, InstancedMesh, Mesh, MeshBasicMaterial, OctahedronGeometry, type Group, Matrix4, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { hex } from "@/world/palette";
import { STATIONS } from "@/world/workshop/flow/flow";
import { type LanternRing, lanternTower, TOWER, TOWER_FOOT } from "@/world/workshop/machines";
import { canvasFonts, useFontsReady } from "../../world/fonts";
import { fit } from "../../world/painters/draw";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake, nodeOf } from "../instances";
import { Machine } from "../Machine";
import { PALETTE, readable } from "../materials";
import { type RideRef, storeysLit } from "../ride-ref";
import { AREA_COLORS } from "../shapes";
import { useModel } from "../useModel";

const FOOT = TOWER_FOOT, SPEED = 0.16, BRACKETS = 4;
const CELL = { w: 512, h: 168 }, COLUMNS = 4;

/** Just outside the storeys' eight walls. */
const WALL = 2.02;
const LANTERNS = 60, SIZE = new Vector3();
/** Rises fast, holds, and fades: 0 at both ends of a show. */
const swell = (done: number) => Math.min(1, done * 8, (1 - done) * 4);

type Rings = readonly LanternRing[];
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const around = (angle: number) => new Matrix4().makeRotationY(angle);

/** The names of one tower on one sheet, and each ring's plates cut from it. */
function lettering(rings: Rings, family: string) {
  const total = rings.reduce((n, r) => n + r.plates.length, 0), cv = document.createElement("canvas");
  cv.width = CELL.w * COLUMNS;
  cv.height = CELL.h * Math.ceil(total / COLUMNS);
  const g = cv.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  let k = 0;
  const geometries = rings.map((ring) =>
    mergeGeometries(ring.plates.map(({ label, title, angle }) => {
      const x = (k % COLUMNS) * CELL.w, y = Math.floor(k++ / COLUMNS) * CELL.h;
      g.fillStyle = title ? hex(AREA_COLORS[1]) : "#f4ead2";
      g.fillRect(x, y, CELL.w, CELL.h);
      g.fillStyle = title ? "#fff5e0" : "#2b2320";
      fit(g, label, CELL.w - 60, 104, 800, family);
      g.fillText(label, x + CELL.w / 2, y + CELL.h / 2 + 5);
      const plate: BufferGeometry = new PlaneGeometry(1.54, 0.5), uv = plate.getAttribute("uv") as BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * CELL.w) / cv.width, 1 - (y + (1 - uv.getY(i)) * CELL.h) / cv.height);
      return plate.applyMatrix4(around(angle).multiply(at(0, -0.51, ring.radius + 0.096)));
    })));
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, roughness: 0.55, ...readable(map) });
  return { geometries, material, all: [map, material, ...geometries] };
}

/** The storeys that data has reached glow all round, one after the other from below. */
function Storeys({ ride, rings }: { ride: RideRef; rings: Rings }) {
  const still = usePrefersReducedMotion(), bright = useRef<number[]>([]);
  const m = useMemo(() => {
    const wall = new CylinderGeometry(WALL, WALL, TOWER.storey * 0.8, 8, 1, true).rotateY(Math.PI / 8), light = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
    const mesh = new InstancedMesh(wall, light, rings.length), color = new Color();
    rings.forEach((r, i) => mesh.setMatrixAt(i, at(0, FOOT + (i + 0.5) * TOWER.storey, 0).scale(new Vector3(r.width, 1, r.width))));
    const show = (levels: readonly number[]) => {
      levels.forEach((v, i) => mesh.setColorAt(i, color.set(0xffa63d).multiplyScalar(1.5 * v)));
      mesh.instanceColor!.needsUpdate = true;
      mesh.visible = levels.some((v) => v > 0.01);
    };
    show(rings.map(() => 0));
    return { mesh, show, all: [wall, light, mesh] };
  }, [rings]);
  useDisposeOnChange(m.all);
  useFrame((_, dt) => {
    // As many storeys as the data has reached of its four stations.
    const lit = (storeysLit(ride) / STATIONS) * rings.length;
    bright.current = rings.map((_, i) => {
      const was = bright.current[i] ?? 0, to = i < Math.round(lit) ? 1 : 0;
      return still ? to : was + (to - was) * Math.min(1, dt * 5);
    });
    m.show(bright.current);
  });
  return <primitive object={m.mesh} />;
}

/** When the bell rings: small lanterns climb round the tower from its steps, and two beams sweep the yard from the top. */
function Show({ ride, top }: { ride: RideRef; top: number }) {
  const m = useMemo(() => {
    const beam = mergeGeometries([1, -1].map((s) => new ConeGeometry(2.8, 34, 20, 1, true).translate(0, -17, 0).rotateZ(s * 0.95)));
    const ray = new MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
    const lantern = new OctahedronGeometry(0.3).scale(1, 1.5, 1), glow = new MeshBasicMaterial({ color: 0xffa92e, toneMapped: false });
    const rising = new InstancedMesh(lantern, glow, LANTERNS);
    rising.frustumCulled = false;
    const play = (done: number) => {
      ray.opacity = 0.11 * swell(done);
      for (let i = 0; i < LANTERNS; i++) {
        // Each leaves a little after the one before, climbs in a spiral and shrinks away.
        const t = Math.min(1, Math.max(0, (done - (i / LANTERNS) * 0.5) / 0.5)), a = i * 2.4 + t * 3, r = 4.6 + (i % 4) * 0.7;
        rising.setMatrixAt(i, at(Math.sin(a) * r, 0.8 + t * (top + (i % 3) * 2), Math.cos(a) * r).scale(SIZE.setScalar(Math.min(1, 7 * t, 5 * (1 - t)))));
      }
      rising.instanceMatrix.needsUpdate = true;
    };
    return { beam, ray, rising, play, all: [beam, ray, lantern, glow, rising] };
  }, [top]);
  useDisposeOnChange(m.all);
  const all = useRef<Group>(null), beams = useRef<Mesh>(null);
  useFrame(() => {
    const left = ride.show.skills;
    if (!all.current || !beams.current) return;
    all.current.visible = left > 0;
    if (!left) return;
    beams.current.rotation.y = (1 - left) * Math.PI * 4;
    m.play(1 - left);
  });
  return (
    <group ref={all} visible={false}>
      <mesh ref={beams} geometry={m.beam} material={m.ray} position-y={top + 1.5} />
      <primitive object={m.rising} />
    </group>
  );
}

function Detailed({ ride, rings, height }: { ride: RideRef; rings: Rings; height: number }) {
  const still = usePrefersReducedMotion(), fontsReady = useFontsReady();
  const model = useModel("/models/lantern-tower.glb");
  const m = useMemo(() => {
    const storeys = bake(model, "storey", rings.length), arms = bake(model, "bracket", rings.length * BRACKETS);
    const hoops = bake(model, "ring", rings.length), plates = bake(model, "plate", rings.reduce((n, r) => n + r.plates.length, 0));
    rings.forEach((r, i) => {
      const y = FOOT + i * TOWER.storey, wide = r.radius / TOWER.ring;
      storeys.put(i, at(0, y, 0).scale(new Vector3(r.width, 1, r.width)));
      for (let k = 0; k < BRACKETS; k++) arms.put(i * BRACKETS + k, at(0, y, 0).multiply(around(Math.PI / 4 + (k * Math.PI) / 2)).scale(new Vector3(wide, 1, 1)));
      hoops.put(i, at(0, y, 0).scale(new Vector3(wide, 1, wide)));
    });
    // Small glints and thin brass gain nothing from casting shadows of their own.
    for (const mesh of [...arms.meshes, ...hoops.meshes, ...plates.meshes, ...storeys.meshes.slice(1)]) mesh.castShadow = false;
    const glow = new MeshStandardMaterial({ ...PALETTE.lamp, emissive: 0xffb545 });
    const lamp = nodeOf(model, "lamp");
    lamp.traverse((o) => {
      if (o instanceof Mesh) [o.material, o.castShadow] = [glow, false];
    });
    return { fixed: [storeys, arms, hoops].flatMap((c) => c.meshes), all: [glow, ...[storeys, arms, hoops, plates].flatMap((c) => c.all)], plates, glow, lamp, foot: nodeOf(model, "foot"), head: nodeOf(model, "head") };
  }, [model, rings]);
  useDisposeOnChange(m.all);
  const text = useMemo(() => (fontsReady ? lettering(rings, canvasFonts().display) : null), [fontsReady, rings]);
  useDisposeOnChange(useMemo(() => text?.all ?? null, [text]));

  const names = useRef<(Group | null)[]>([]), angle = useRef(0);
  const turn = useMemo(() => () => {
    let k = 0;
    rings.forEach((r, i) => {
      const a = r.turn * angle.current;
      names.current[i]?.rotation.set(0, a, 0);
      for (const p of r.plates) m.plates.put(k++, at(0, FOOT + r.y, 0).multiply(around(a + p.angle)).multiply(at(0, 0, r.radius)));
    });
  }, [m, rings]);
  useEffect(turn, [turn, text]);
  useFrame((_, dt) => {
    const life = ride.life.skills;
    const cheer = ride.show.skills ? swell(1 - ride.show.skills) : 0;
    m.glow.emissiveIntensity = 3 + 1.5 * life + 3 * cheer;
    if (still || !life) return;
    angle.current += Math.min(dt, 0.1) * life * SPEED * (1 + 9 * cheer);
    turn();
  });
  const top = rings[rings.length - 1].width;
  return (
    <>
      <primitive object={m.foot} />
      {[...m.fixed, ...m.plates.meshes].map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <group position-y={FOOT + height} scale={[top * 1.12, 1, top * 1.12]}>
        <primitive object={m.head} />
        <primitive object={m.lamp} />
      </group>
      <Storeys ride={ride} rings={rings} />
      {!still && <Show ride={ride} top={FOOT + height} />}
      {text && rings.map((r, i) => (
        <group key={i} ref={(g) => void (names.current[i] = g)} position-y={FOOT + r.y}>
          <mesh geometry={text.geometries[i]} material={text.material} />
        </group>
      ))}
    </>
  );
}

/** The tower's outline with its rings, for far away and while loading. */
function Simple({ rings, height }: { rings: Rings; height: number }) {
  const m = useMemo(() => {
    const b = new Batch(), CREAM = 0xefe3c8, BRASS = 0xdca63a, top = FOOT + height;
    b.cylinder(CREAM, [3.7, 4.2, 0.66], [0, 0.33, 0], undefined, 12).cylinder(CREAM, [2.3, 2.3, FOOT], [0, FOOT / 2, 0], undefined, 8);
    rings.forEach((r, i) => {
      b.cylinder(CREAM, [1.8 * r.width, 1.8 * r.width, TOWER.storey], [0, FOOT + (i + 0.5) * TOWER.storey, 0], undefined, 8);
      b.cylinder(BRASS, [r.radius, r.radius, 0.12], [0, FOOT + r.y, 0], undefined, 14);
      for (const p of r.plates) b.box(CREAM, [1.6, 0.55, 0.08], [Math.sin(p.angle) * r.radius, FOOT + r.y - 0.5, Math.cos(p.angle) * r.radius], [0, p.angle, 0]);
    });
    b.cylinder(CREAM, [0.8, 1.4, 2.4], [0, top + 1.2, 0], undefined, 8).cone(0x5f9f8c, 1.2, 2.1, [0, top + 3.5, 0], 8);
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, [rings, height]);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow />;
}

export function LanternTower({ ride }: { ride: RideRef }) {
  const { content } = useLanguage();
  const { rings, height } = useMemo(() => lanternTower(content.skills), [content.skills]);
  return (
    <Machine ride={ride} area="skills" standIn={<Simple rings={rings} height={height} />}>
      <Detailed ride={ride} rings={rings} height={height} />
    </Machine>
  );
}
