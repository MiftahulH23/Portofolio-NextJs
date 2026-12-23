"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type BufferGeometry, type Camera, Euler, type Group, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Tier } from "@/world/store";
import { CAR, TRAINS } from "@/world/workshop/traffic/trains";
import { glowTexture } from "../../world/painters/signs";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { weather } from "../dusk/look";
import { onePiece } from "../instances";
import { ModelBoundary } from "../ModelBoundary";
import type { RideRef } from "../ride-ref";
import { BRASS, CREAM, DARK_WOOD, GREEN, WOOD } from "../shapes";
import { PALM_URL, piece } from "../dusk/oil-palm";
import { useModel } from "../useModel";
import { distanceInView, filler, standAt } from "./many";

const CARS = TRAINS * CAR.count;
/** Nearer than this a car is the model with turning wheels; beyond the second it is too small to see. */
const NEAR: Record<Tier, number> = { high: 32, low: 20 }, GONE = 140;
const LAMP = 0xfff1c9;
/** Fresh each time, as the caller disposes them. */
const paint = () => weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12 }), 0.8);

/** Height of a wagon's floor. */
const FLOOR = 0.68;
/** Sacks of rice, laid crosswise in three layers. */
function sacks() {
  const b = new Batch(8), JUTE = [0xd8c49a, 0xcbb487, 0xe0cfa8];
  for (const [i, [x, y, z]] of ([[-0.29, 0, -0.66], [0.29, 0, -0.66], [-0.29, 0, -0.22], [0.29, 0, -0.22], [-0.29, 0, 0.22], [0.29, 0, 0.22], [-0.29, 0, 0.66], [0.29, 0, 0.66], [-0.24, 1, -0.44], [0.27, 1, -0.44], [-0.27, 1, 0], [0.25, 1, 0.02], [-0.25, 1, 0.45], [0.27, 1, 0.44], [0.02, 2, -0.24], [-0.03, 2, 0.24]] as const).entries()) {
    const turn = ((i * 7) % 5) * 0.05 - 0.1, at: [number, number, number] = [x, FLOOR + 0.13 + y * 0.215, z];
    b.ball(JUTE[i % 3], 0.3, at, [1, 0.46, 0.76], 1).box(0x8a5a3a, [0.012, 0.16, 0.14], [x + Math.cos(turn) * (x > 0 ? 0.28 : -0.28), at[1], z], [0, turn, 0]);
  }
  return b.build();
}
/** Bunches of oil palm fruit, heaped. */
function fruit(model: Group) {
  const one = piece(model, "bunch"), heap: BufferGeometry[] = [];
  for (const [i, [x, y, z]] of ([[-0.3, 0, -0.68], [0.28, 0, -0.62], [-0.27, 0, -0.1], [0.31, 0, -0.04], [-0.3, 0, 0.46], [0.27, 0, 0.52], [0, 0.32, -0.36], [-0.05, 0.34, 0.2], [0.03, 0.28, 0.72]] as const).entries()) heap.push(one.clone().applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(i, i * 2.3, i * 0.7)).scale(new Vector3(0.92, 0.92, 0.92)).setPosition(x, FLOOR + 0.26 + y, z)));
  const g = mergeGeometries(heap);
  for (const o of [one, ...heap]) o.dispose();
  return g;
}
const loaded = (wagon: BufferGeometry, load: BufferGeometry) => {
  const g = mergeGeometries([wagon, load]);
  load.dispose();
  return g;
};

/** Far off, and as a shadow: a few boxes with the same outline. */
function plainCars() {
  const engine = new Batch(6), wagon = new Batch(6);
  for (const b of [engine, wagon]) b.box(DARK_WOOD, [1.2, 0.35, 2.4], [0, 0.42, 0]);
  engine.box(GREEN, [1.25, 0.6, 1.1], [0, 0.85, 0.6]).box(GREEN, [1.35, 0.1, 1.7], [0, 1.7, -0.35]).box(BRASS, [0.1, 0.9, 1.2], [-0.55, 1.2, -0.4]).box(BRASS, [0.1, 0.9, 1.2], [0.55, 1.2, -0.4]).box(LAMP, [0.8, 0.14, 0.06], [0, 0.85, 1.18]);
  wagon.box(WOOD, [1.3, 0.4, 2.2], [0, 0.75, 0]).box(CREAM, [1, 0.4, 1.7], [0, 1.1, 0]);
  return [engine.build(), wagon.build()] as const;
}

function Plain({ ride, near, tier }: { ride: RideRef; near: number; tier: Tier }) {
  const m = useMemo(() => {
    const [engine, wagon] = plainCars(), look = paint(), unseen = new MeshStandardMaterial({ colorWrite: false, depthWrite: false });
    const kinds = [filler(engine, look, TRAINS), filler(wagon, look, CARS - TRAINS)], shade = filler(wagon, unseen, CARS);
    // One shape for every shadow, which saves drawing calls.
    shade.mesh.castShadow = true;
    // Without shadows a soft dark patch keeps the wheels on the road.
    const plane = new PlaneGeometry(2.1, 3.3).rotateX(-Math.PI / 2).translate(0, 0.04, 0), dark = new MeshBasicMaterial({ map: glowTexture(), color: 0x2b2320, transparent: true, opacity: 0.6, depthWrite: false }), patch = filler(plane, dark, CARS);
    const all = [...kinds, shade, patch], at = new Matrix4();
    const draw = (camera: Camera) => {
      all.forEach((f) => f.clear());
      for (const cars of ride.cars.slice(0, TRAINS)) cars.forEach((c, i) => {
        // A shadow may reach into view from beside the camera.
        const far = distanceInView(camera, c, 14), k = i ? 1 : 0;
        if (far > GONE) return;
        standAt(at, c);
        if (far >= near) kinds[k].add(at);
        if (far > 42) return;
        if (tier === "high") shade.add(at);
        else patch.add(at);
      });
      all.forEach((f) => f.done());
    };
    return { meshes: all.map((f) => f.mesh), draw, all: [engine, wagon, look, unseen, plane, dark, ...all.map((f) => f.mesh)] };
  }, [ride, near, tier]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(camera));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

function Fine({ ride, near }: { ride: RideRef; near: number }) {
  const model = useModel("/models/cargo-train.glb"), palms = useModel(PALM_URL);
  const m = useMemo(() => {
    const look = paint(), wagon = onePiece(model, "wagon"), shapes = [onePiece(model, "engine"), loaded(wagon, sacks()), loaded(wagon, fruit(palms)), onePiece(model, "wheel")], [engine, rice, palm, wheels] = shapes.map((g, i) => filler(g, look, i === 3 ? CARS * 4 : TRAINS));
    wagon.dispose();
    const kinds = [engine, rice, palm], all = [...kinds, wheels], at = new Matrix4(), wheel = new Matrix4(), roll = new Matrix4();
    for (const f of all) f.mesh.receiveShadow = true;
    const draw = (camera: Camera) => {
      all.forEach((f) => f.clear());
      ride.cars.slice(0, TRAINS).forEach((cars, t) => {
        roll.makeRotationX((ride.trains[t].s / CAR.wheel) % (Math.PI * 2));
        cars.forEach((c, i) => {
          if (distanceInView(camera, c) >= near) return;
          kinds[i].add(standAt(at, c));
          for (const x of [-0.58, 0.58]) for (const z of [-CAR.axle, CAR.axle]) wheels.add(wheel.makeTranslation(x, CAR.wheel, z).premultiply(at).multiply(roll));
        });
      });
      all.forEach((f) => f.done());
    };
    return { meshes: all.map((f) => f.mesh), draw, all: [look, ...shapes, ...all.map((f) => f.mesh)] };
  }, [model, palms, ride, near]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(camera));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

export function Trains({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const near = NEAR[tier];
  return (
    <ModelBoundary standIn={<Plain ride={ride} near={0} tier={tier} />}>
      <Fine ride={ride} near={near} />
      <Plain ride={ride} near={near} tier={tier} />
    </ModelBoundary>
  );
}
