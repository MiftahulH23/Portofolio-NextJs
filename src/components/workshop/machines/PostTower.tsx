"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { stateOf } from "@/world/workshop/games/game";
import { letterAt, TUBE } from "@/world/workshop/post";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { bake } from "../instances";
import { Machine } from "../Machine";
import { workshopMaterial } from "../materials";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";

const CREAM = 0xefe3c8, RED = 0xb8432f, BRASS = 0xdca63a, PATINA = 0x5f9f8c, DARK = 0x3a3331, WHITE = 0xfff8ea;
const LETTERS = 6, TRIP = 11, PLANES = 10, CLOCK = 7.05, UP = new Vector3(0, 1, 0);
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const point = (t: number) => new Vector3(...Object.values(letterAt(t)));

/** Upright, with its long side along `way`. */
function facing(pos: Vector3, way: Vector3, size = 1) {
  const x = way.clone().normalize(), z = new Vector3().crossVectors(x, UP).normalize(), y = new Vector3().crossVectors(z, x);
  return new Matrix4().makeBasis(x, y, z).scale(new Vector3(size, size, size)).setPosition(pos);
}

/** The glass tube, its brass rings, and the letters on their way down. */
function mail() {
  const path = new CatmullRomCurve3(Array.from({ length: 81 }, (_, i) => point(i / 80)));
  const glass = new TubeGeometry(path, 110, TUBE, 9), tube = new Mesh(glass, workshopMaterial("clear"));
  tube.renderOrder = 1;
  const holder = new Batch().add(new TorusGeometry(TUBE + 0.03, 0.045, 5, 12).rotateY(Math.PI / 2), BRASS).box(BRASS, [0.07, 0.07, 1], [0, 0, 0.78]).build();
  const envelope = new Batch().box(WHITE, [0.44, 0.28, 0.04], [0, 0, 0]).extrude(RED, [[-0.2, 0.13], [0.2, 0.13], [0, -0.03]], 0.06, [0, 0, -0.03]).build();
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  const rings = new InstancedMesh(holder, paint, 7), letters = new InstancedMesh(envelope, paint, LETTERS);
  rings.castShadow = true;
  rings.frustumCulled = letters.frustumCulled = false;
  for (let k = 0; k < 7; k++) {
    const t = (k + 1) / 8, p = point(t), level = point(t + 0.002).sub(p).setY(0);
    rings.setMatrixAt(k, facing(p, level.negate()));
  }
  const run = (time: number) => {
    let leaving = 0;
    for (let i = 0; i < LETTERS; i++) {
      const p = (time / TRIP + i / LETTERS) % 1, pos = point(p), way = point(Math.min(1, p + 0.004)).sub(point(Math.max(0, p - 0.004)));
      leaving = Math.max(leaving, 1 - Math.min(p, 1 - p) * 22);
      letters.setMatrixAt(i, facing(pos, way, Math.min(1, p * 40, (1 - p) * 40)));
    }
    letters.instanceMatrix.needsUpdate = true;
    return leaving;
  };
  return { meshes: [tube, rings, letters], run, all: [glass, holder, envelope, paint, rings, letters] };
}

/** Paper planes that circle the tower during its show. */
function planes() {
  const geometry = new BufferGeometry();
  const nose = [0, 0, 0.62], tail = [0, 0, -0.4], keel = [0, -0.2, -0.4], left = [-0.42, 0.1, -0.46], right = [0.42, 0.1, -0.46];
  geometry.setAttribute("position", new Float32BufferAttribute([nose, tail, left, nose, right, tail, nose, keel, tail].flat(), 3));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({ color: WHITE, side: DoubleSide, roughness: 0.8 }), mesh = new InstancedMesh(geometry, material, PLANES);
  mesh.frustumCulled = false;
  const m = new Matrix4(), size = new Vector3();
  /** `left` of the show runs from 1 to 0; at 0 nothing is drawn. */
  const play = (left: number) => {
    const done = 1 - left;
    mesh.visible = left > 0;
    for (let i = 0; i < PLANES; i++) {
      const p = Math.min(1, Math.max(0, done * 1.35 - i * 0.035)), a = (i / PLANES) * 6.283 + p * 11, r = 2.4 + 3.6 * Math.min(1, p * 4) + (i % 3) * 0.7;
      const y = 5.5 + (i % 4) * 1.1 + 2.4 * p + Math.sin(a * 2 + i) * 0.35;
      m.makeRotationY(a + Math.PI / 2).multiply(new Matrix4().makeRotationZ(-0.45)).scale(size.setScalar(1.5 * Math.min(1, p * 10, (1 - p) * 8)));
      mesh.setMatrixAt(i, m.setPosition(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, play, all: [geometry, material, mesh] };
}

function Detailed({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion(), model = useModel("/models/post-tower.glb");
  const m = useMemo(() => {
    const tower = bake(model, "tower"), flag = bake(model, "flag"), hatch = bake(model, "hatch"), post = mail(), flock = planes();
    tower.put(0, new Matrix4());
    const needle = new Batch().box(DARK, [1, 1, 1], [0, 0.4, 0]).build(), ink = new MeshStandardMaterial({ vertexColors: true }), hands = new InstancedMesh(needle, ink, 2);
    for (const mesh of [...flag.meshes, ...hatch.meshes, hands]) mesh.frustumCulled = false;
    const hand = (i: number, turns: number, long: number, wide: number) =>
      hands.setMatrixAt(i, at(0, CLOCK, 1.58 + i * 0.03).multiply(new Matrix4().makeRotationZ(-turns * Math.PI * 2)).scale(new Vector3(wide, long, 0.025)));
    const run = (time: number, extra: number) => {
      const open = post.run(time);
      hatch.put(0, at(0, 5.3, 1.56).multiply(new Matrix4().makeRotationX(0.25 + 1.1 * open)));
      flag.put(0, at(0, 13.33, 0).multiply(new Matrix4().makeRotationY(Math.sin(time * 0.35) * 0.9 + 0.5 + extra * 9)));
      // The hour where the visitor is; the hands race around during the show.
      const now = new Date(), minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + extra * 720;
      hand(0, minutes / 720, 0.52, 0.11);
      hand(1, minutes / 60, 0.8, 0.07);
      hands.instanceMatrix.needsUpdate = true;
    };
    return { meshes: [...tower.meshes, ...flag.meshes, ...hatch.meshes, hands, ...post.meshes], flock, run, all: [...tower.all, ...flag.all, ...hatch.all, needle, ink, hands, ...post.all, ...flock.all] };
  }, [model]);
  useDisposeOnChange(m.all);
  const time = useRef(3);
  useEffect(() => m.run(time.current, 0), [m]);
  useFrame((_, dt) => {
    const life = ride.life.contact, sent = stateOf(ride.referee, "letters") ? ride.referee.play!.hit : 0, left = still ? 0 : ride.show.contact;
    m.flock.play(left);
    if (still || !life) return;
    time.current += Math.min(dt, 0.1) * life * (left ? 3 : 1 + 5 * sent);
    m.run(time.current, left ? 1 - left * left * (3 - 2 * left) : 0);
  });
  return (
    <>
      {m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <primitive object={m.flock.mesh} />
    </>
  );
}

function Simple() {
  const m = useMemo(() => {
    const b = new Batch().cylinder(CREAM, [3.4, 3.7, 0.7], [0, 0, 0], undefined, 8).box(RED, [3, 7.6, 3], [0, 4.9, 0]).box(CREAM, [3.3, 0.9, 3.3], [0, 0.8, 0]);
    for (const x of [-1.42, 1.42]) for (const z of [-1.42, 1.42]) b.box(CREAM, [0.42, 8.4, 0.42], [x, 4.6, z]);
    b.box(CREAM, [3.9, 0.26, 3.9], [0, 8.8, 0]).cylinder(CREAM, [1, 1, 0.1], [0, CLOCK, 1.5], [Math.PI / 2, 0, 0]).box(RED, [1.24, 2.1, 0.7], [0, 1.4, 2.85]);
    b.cylinder(PATINA, [1.2, 3.18, 1.6], [0, 9.7, 0], [0, Math.PI / 4, 0], 4).cylinder(PATINA, [0.18, 1.2, 1.6], [0, 11.3, 0], [0, Math.PI / 4, 0], 4).cylinder(BRASS, [0.03, 0.08, 1.3], [0, 12.7, 0], undefined, 6);
    return { geometry: b.build(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  }, []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  return <mesh geometry={m.geometry} material={m.material} castShadow />;
}

export function PostTower({ ride }: { ride: RideRef }) {
  return (
    <Machine ride={ride} area="contact" standIn={<Simple />}>
      <Detailed ride={ride} />
    </Machine>
  );
}
