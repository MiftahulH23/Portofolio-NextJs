"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CylinderGeometry, Color, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3, type Group as Model } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { BOOTH, type ProjectMachine, projectMachines } from "@/world/workshop/machines";
import { canvasFonts, useFontsReady } from "../../world/fonts";
import { setFont } from "../../world/painters/draw";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake, nodeOf } from "../instances";
import { Machine } from "../Machine";
import { workshopMaterial } from "../materials";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { Petals } from "./Petals";
import { signSheet } from "./signs";

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const place = (m: ProjectMachine) => at(m.x, 0, m.z).multiply(new Matrix4().makeRotationY(m.turn));
const ease = (t: number) => t * t * (3 - 2 * t);
/** Goes up and comes back once while `t` runs from `from` to `to`. */
const pulse = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from)));

interface Works { meshes: Mesh[]; all: { dispose(): void }[]; run(t: number): void }
type Build = (model: Model, home: Matrix4) => Works;
type Baked = ReturnType<typeof bake>;
const works = (home: Matrix4, fixed: Baked, moving: Baked[], run: (t: number) => void, extra: Partial<Works> = {}): Works => {
  fixed.put(0, home);
  const parts = [fixed, ...moving];
  // Their shadows would fall inside the shadow of the gate and the machine itself.
  for (const mesh of moving.flatMap((p) => p.meshes)) mesh.castShadow = false;
  return { meshes: [...parts.flatMap((p) => p.meshes), ...(extra.meshes ?? [])], all: [...parts.flatMap((p) => p.all), ...(extra.all ?? [])], run };
};

/** A ram strikes the medal in the middle, and the ring of finished medals moves on. */
const awards: Build = (model, home) => {
  const ram = bake(model, "awards_press"), table = bake(model, "awards_table");
  return works(home, bake(model, "awards"), [ram, table], (t) => {
    const beat = (t / 2.6) % 1, turns = Math.floor(t / 2.6) + ease(Math.min(1, Math.max(0, (beat - 0.5) * 2)));
    ram.put(0, home.clone().multiply(at(0, 1.72 - 0.56 * pulse(beat, 0.02, 0.5) ** 0.6, 0.35)));
    table.put(0, home.clone().multiply(at(0, 0.9, 0.35)).multiply(new Matrix4().makeRotationY((turns * Math.PI) / 4)));
  });
};

const WASTE = [0x4fa56b, 0xf0b429, 0x3f8fd0];
/** A sieve drum turns, and what falls out drops in the bin of its own colour. */
const sorter: Build = (model, home) => {
  const drum = bake(model, "sorter_drum"), pebble = new IcosahedronGeometry(0.15, 0), paint = new MeshStandardMaterial({ roughness: 0.5 });
  const waste = new InstancedMesh(pebble, paint, 9);
  waste.frustumCulled = false;
  for (let i = 0; i < waste.count; i++) waste.setColorAt(i, new Color(WASTE[i % 3]));
  return works(home, bake(model, "sorter"), [drum], (t) => {
    drum.put(0, home.clone().multiply(at(0, 2.45, 0.3)).multiply(new Matrix4().makeRotationX(t * 0.9)));
    for (let i = 0; i < waste.count; i++) {
      const p = (t / 3.2 + i / waste.count) % 1, bin = ((i % 3) - 1) * 1.1, start = Math.sin(i * 5) * 0.7;
      // Tumbles in the drum first, then falls in an arc.
      const fall = Math.max(0, (p - 0.45) / 0.55), a = t * 2 + i, r = 0.42;
      const x = start + (bin - start) * fall, y = fall ? 1.95 + 0.35 * fall - 1.25 * fall * fall : 2.2 + Math.abs(Math.sin(a)) * 0.35, z = 0.3 + (fall ? 1.05 * fall : Math.cos(a) * r);
      waste.setMatrixAt(i, home.clone().multiply(at(x, y, z)).multiply(new Matrix4().makeRotationZ(t * 3 + i)));
    }
    waste.instanceMatrix.needsUpdate = true;
  }, { meshes: [waste], all: [pebble, paint, waste] });
};

const STOPS: readonly [number, number][] = [[-1.15, 0.98], [0, 2.08], [1.15, 0.98], [1.15, 3.18], [0, 0.98], [-1.15, 2.08]];
/** A lift rolls along the rack and stops at one shelf after another. */
const shelves: Build = (model, home) => {
  const mast = bake(model, "shelves_mast"), lift = bake(model, "shelves_lift");
  return works(home, bake(model, "shelves"), [mast, lift], (t) => {
    const s = t / 2.4, i = Math.floor(s), f = ease(Math.min(1, (s - i) * 1.5)), [ax, ay] = STOPS[i % STOPS.length], [bx, by] = STOPS[(i + 1) % STOPS.length];
    const x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
    mast.put(0, home.clone().multiply(at(x, 0, 0)));
    lift.put(0, home.clone().multiply(at(x, y, 0)));
  });
};

const RIM = { x: -0.2, tea: 2.23, spout: 2.92 };
/** The kettle tips and fills the glass. */
const tea: Build = (model, home) => {
  const kettle = bake(model, "tea_kettle"), stream = new CylinderGeometry(0.05, 0.035, 1, 8).translate(0, -0.5, 0), pour = new Mesh(stream, workshopMaterial("tea"));
  const cups = ["tea_liquid", "tea_glass"].map((name) => {
    const part = nodeOf(model, name).children.length ? nodeOf(model, name).children[0] : nodeOf(model, name), mesh = (part as Mesh).clone();
    mesh.matrix.copy(home).multiply(part.matrixWorld);
    return mesh;
  });
  cups[1].renderOrder = 1;
  cups[1].castShadow = false;
  for (const mesh of [pour, ...cups]) mesh.matrixAutoUpdate = false;
  return works(home, bake(model, "tea"), [kettle], (t) => {
    const p = (t / 6.5) % 1, tip = Math.min(1, pulse(p, 0.05, 0.75) * 1.6), flow = Math.max(0, tip - 0.75) * 4;
    kettle.put(0, home.clone().multiply(at(0.8, 3.15, 0.35)).multiply(new Matrix4().makeRotationZ(0.55 * tip)));
    pour.visible = flow > 0.01;
    pour.matrix.copy(home).multiply(at(RIM.x, RIM.spout, 0.35)).scale(new Vector3(flow, RIM.spout - RIM.tea, flow));
    pour.matrixWorldNeedsUpdate = true;
  }, { meshes: [pour, ...cups], all: [stream] });
};

const BUILD = { awards, sorter, shelves, tea };

function titleSign(m: ProjectMachine, family: string) {
  return {
    w: 3.78, h: 0.88, at: place(m).multiply(at(0, 4.64, -1.15)),
    paint(g: CanvasRenderingContext2D, w: number, h: number) {
      g.fillStyle = "#1f5c43";
      g.fillRect(0, 0, w, h);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#fff5e0";
      // Two lines when that lets the letters be larger.
      const words = m.title.split(" ");
      let lines = [m.title], size = 0;
      for (let cut = 0; cut < words.length; cut++) {
        const tried = cut ? [words.slice(0, cut).join(" "), words.slice(cut).join(" ")] : [m.title];
        setFont(g, 800, 100, family);
        const s = Math.min((h * 0.8) / tried.length / 1.12, (100 * (w - 50)) / Math.max(...tried.map((l) => g.measureText(l).width)));
        if (s > size) [lines, size] = [tried, s];
      }
      setFont(g, 800, size, family);
      lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.05));
    },
  };
}

function Detailed({ ride, list }: { ride: RideRef; list: readonly ProjectMachine[] }) {
  const still = usePrefersReducedMotion(), fontsReady = useFontsReady(), model = useModel("/models/project-machines.glb");
  const m = useMemo(() => {
    model.updateMatrixWorld(true);
    const booths = bake(model, "booth", list.length), machines = list.map((p) => BUILD[p.kind](model, place(p)));
    list.forEach((p, i) => booths.put(i, place(p)));
    const meshes = [...booths.meshes, ...machines.flatMap((w) => w.meshes)];
    // Their places are set after they are made, so what is in view is not known here.
    for (const mesh of meshes) mesh.frustumCulled = false;
    return { meshes, all: [...booths.all, ...machines.flatMap((w) => w.all)], run: (t: number) => machines.forEach((w, i) => w.run(t + i * 1.7)) };
  }, [model, list]);
  useDisposeOnChange(m.all);
  const text = useMemo(() => (fontsReady ? signSheet(list.map((p) => titleSign(p, canvasFonts().display))) : null), [fontsReady, list]);
  useDisposeOnChange(text?.all ?? null);
  const petals = useMemo(() => list.map((p): [number, number, number] => [p.x, 5.6, p.z + 1]), [list]);
  const time = useRef(1.2);
  useEffect(() => m.run(time.current), [m]);
  useFrame((_, dt) => {
    const life = ride.life.projects;
    if (still || !life) return;
    time.current += Math.min(dt, 0.1) * life * (ride.show.projects ? 3 : 1);
    m.run(time.current);
  });
  return (
    <>
      {m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      {text && <mesh geometry={text.geometry} material={text.material} />}
      {!still && <Petals ride={ride} area="projects" from={petals} />}
    </>
  );
}

const TRADE = { awards: 0xdca63a, sorter: 0x2f7d5b, shelves: 0xc08c50, tea: 0xb4561a };

/** Name gates with a block for each machine, for far away and while loading. */
function Simple({ list }: { list: readonly ProjectMachine[] }) {
  const m = useMemo(() => {
    const b = new Batch();
    for (const { x, z, turn, kind } of list) {
      b.from({ at: [x, 0, z], turn: [0, turn, 0] }).cylinder(0xefe3c8, [BOOTH - 0.2, BOOTH, 0.6], [0, 0.05, 0], undefined, 12);
      for (const s of [-1, 1]) b.box(0xefe3c8, [0.24, 5, 0.24], [s * 1.95, 2.8, -1.25]);
      b.box(0x2f7d5b, [3.96, 1.06, 0.17], [0, 4.64, -1.25]).box(0x5f9f8c, [4.7, 0.5, 1.4], [0, 5.55, -1.25]).box(0x5f9f8c, [4.7, 0.5, 0.4], [0, 6, -1.25]);
      b.cylinder(TRADE[kind], [0.9, 0.9, 2.2], [0, 1.45, 0.3], undefined, 8);
    }
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, [list]);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow />;
}

export function ProjectMachines({ ride }: { ride: RideRef }) {
  const { content } = useLanguage();
  const list = useMemo(() => projectMachines(content.projects), [content.projects]);
  return (
    <Machine ride={ride} area="projects" standIn={<Simple list={list} />}>
      <Detailed ride={ride} list={list} />
    </Machine>
  );
}
