"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, AdditiveBlending, PlaneGeometry, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { COURSE } from "@/world/workshop/race/course";
import { ghostAt } from "@/world/workshop/race/ghost";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import type { RideRef } from "../ride-ref";

const ICE = 0xffffff;
/** A plain figure on a bicycle, in one piece: it is only seen as a glow. */
function figure() {
  const b = new Batch(8);
  for (const z of [-0.62, 0.62]) b.add(new TorusGeometry(0.44, 0.035, 6, 22), ICE, { at: [0, 0.46, z], turn: [0, Math.PI / 2, 0] });
  const bar = (from: [number, number, number], to: [number, number, number], r: number) => {
    const a = new Vector3(...from), way = new Vector3(...to).sub(a), long = way.length();
    b.cylinder(ICE, [r, r, long], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], [Math.atan2(Math.hypot(way.x, way.z), way.y), Math.atan2(way.x, way.z), 0], 6);
  };
  bar([0, 0.46, -0.62], [0, 0.95, -0.22], 0.025);
  bar([0, 0.42, 0], [0, 0.95, 0.42], 0.03);
  bar([0, 0.95, -0.22], [0, 0.95, 0.42], 0.03);
  bar([0, 0.46, 0.62], [0, 1.1, 0.4], 0.028);
  bar([-0.28, 1.12, 0.38], [0.28, 1.12, 0.38], 0.02);
  for (const s of [-1, 1]) {
    bar([s * 0.1, 1, -0.2], [s * 0.13, 0.72, 0.18], 0.075);
    bar([s * 0.13, 0.72, 0.18], [s * 0.13, 0.32 + 0.12 * s, 0.02], 0.055);
    bar([s * 0.18, 1.45, 0.06], [s * 0.26, 1.13, 0.36], 0.045);
  }
  b.add(new CapsuleGeometry(0.15, 0.36, 3, 10), ICE, { at: [0, 1.24, -0.08], turn: [0.45, 0, 0] });
  b.add(new SphereGeometry(0.15, 12, 9), ICE, { at: [0, 1.72, 0.12] });
  return b.build();
}

/** The visitor's own record, riding along as a pale figure. */
export function Rival({ ride }: { ride: RideRef }) {
  const ref = useRef<Mesh>(null);
  const m = useMemo(() => {
    const geometry = figure(), material = new MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    return { geometry, material, fade: (o: number) => void (material.opacity = o) };
  }, []);
  useDisposeOnChange(useMemo(() => [m.geometry, m.material], [m]));
  useFrame(() => {
    const { race, best, state } = ride, run = race && race.phase !== "over" ? best.load() : null;
    // It waits at the start as well, a little to the side.
    const at = run && ghostAt(run.trail, race!.phase === "running" ? race!.seconds : 0);
    if (!ref.current) return;
    ref.current.visible = Boolean(at);
    if (!at) return;
    ref.current.position.set(at.x, at.y, at.z);
    ref.current.rotation.y = at.heading;
    // Riding right through it, it would fill the view.
    m.fade(0.4 * Math.min(1, Math.max(0, (Math.hypot(at.x - state.bike.x, at.z - state.bike.z) - 0.8) / 3)));
  });
  return <mesh ref={ref} geometry={m.geometry} material={m.material} visible={false} frustumCulled={false} />;
}

/** Points from above the rider to the next arch, unless it is right ahead. */
export function Pointer({ ride }: { ride: RideRef }) {
  const ref = useRef<Group>(null), size = useRef(0);
  const m = useMemo(() => ({
    geometry: new Batch().extrude(0xf0b45a, [[0, 0.62], [0.52, -0.42], [0, -0.16], [-0.52, -0.42]], 0.09, [0, 0.045, 0], [Math.PI / 2, 0, 0]).build(),
    material: new MeshStandardMaterial({ vertexColors: true, emissive: 0xff9a2e, emissiveIntensity: 0.7, roughness: 0.4 }),
  }), []);
  useDisposeOnChange(useMemo(() => Object.values(m), [m]));
  useFrame((_, dt) => {
    if (!ref.current) return;
    const { race, state: { bike, y } } = ride, goal = race?.phase === "running" ? COURSE[race.next] : null, turn = goal ? Math.atan2(goal.x - bike.x, goal.z - bike.z) : 0, off = Math.abs(Math.atan2(Math.sin(turn - bike.heading), Math.cos(turn - bike.heading)));
    const wanted = goal && (off > 0.5 || Math.hypot(goal.x - bike.x, goal.z - bike.z) > 45) ? 1 : 0;
    size.current += (wanted - size.current) * Math.min(1, dt * 8);
    ref.current.visible = size.current > 0.02;
    if (goal) ref.current.rotation.set(-0.25, turn, 0, "YXZ");
    ref.current.position.set(bike.x, y + 2.6, bike.z);
    ref.current.scale.setScalar(size.current);
  });
  return <group ref={ref} visible={false}><mesh geometry={m.geometry} material={m.material} /></group>;
}

const STREAKS = 26, FROM = 23, SPAN = 26;
const chance = (i: number) => Math.abs((Math.sin(i * 91.7) * 43758.5453) % 1);
/** Thin streaks of air that rush past a sprinting rider. */
export function Rush({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion(), ref = useRef<Group>(null), strength = useRef(0);
  const m = useMemo(() => {
    const material = new MeshBasicMaterial({ color: 0xffe3bd, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }), mesh = new InstancedMesh(new PlaneGeometry(0.025, 1).rotateX(-Math.PI / 2), material, STREAKS);
    const at = new Matrix4(), size = new Vector3();
    mesh.frustumCulled = false;
    const flow = (gone: number, seen: number) => {
      material.opacity = 0.28 * seen;
      for (let i = 0; i < STREAKS; i++) {
        const side = i % 2 ? 1 : -1, z = SPAN - 9 - ((gone * (0.8 + 0.5 * chance(i)) + chance(i + 50) * SPAN) % SPAN);
        mesh.setMatrixAt(i, at.makeTranslation(side * (1.7 + 4 * chance(i + 9)), 0.4 + 3.2 * chance(i + 20), z).scale(size.set(1, 1, 2 + 3 * chance(i + 30))));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, flow, all: [mesh, mesh.geometry, material] };
  }, []);
  useDisposeOnChange(m.all);
  const gone = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const { bike } = ride.state, wanted = still ? 0 : Math.min(1, Math.max(0, (bike.v - FROM) / 5));
    strength.current += (wanted - strength.current) * Math.min(1, dt * 4);
    ref.current.visible = strength.current > 0.02;
    if (!ref.current.visible) return;
    gone.current += bike.v * dt * 1.4;
    ref.current.position.set(bike.x, ride.state.y, bike.z);
    ref.current.rotation.y = bike.heading;
    m.flow(gone.current, strength.current);
  });
  return <group ref={ref} visible={false}><primitive object={m.mesh} /></group>;
}
