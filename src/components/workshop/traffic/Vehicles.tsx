"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type BufferGeometry, type Camera, Color, type Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import { FORM, type Kind, type Train } from "@/world/workshop/traffic/trains";
import { scootersOf } from "@/world/workshop/village";
import { glowTexture } from "../../world/painters/signs";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { scooterPose } from "../character/poses";
import { onePiece } from "../instances";
import { ModelBoundary } from "../ModelBoundary";
import { PieceMesh } from "../PieceMesh";
import { lighten, type RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { type Look, partsOf, RIDERS, shapeOf } from "../village/people";
import { plainCar, plainScooter } from "../village/stand-ins";
import { distanceInView, standAt } from "./many";

type Wheeled = Exclude<Kind, "train">;
/** Nearer than this it is the model with turning wheels; beyond the second it is too small to see. */
const NEAR: Record<Tier, number> = { high: 30, low: 18 }, GONE: Record<Tier, number> = { high: 150, low: 80 };
/** The paint of those that drive, in turn, and of those that are parked. */
const PAINT: Record<Wheeled, number[]> = { scooter: [0x9c3a2e, 0x3f6f73, 0xd2a441], car: [0xa8b3b5, 0x7c2f33] }, PARKED = [0x35506e, 0xb0b0a6, 0x8c2f2a, 0x3d5a45];
const WHEELS: Record<Wheeled, [number, number][]> = { scooter: [[0, -0.72], [0, 0.72]], car: [[-0.82, -1.38], [0.82, -1.38], [-0.82, 1.38], [0.82, 1.38]] };

/** Somebody in the saddle, in one piece. */
function rider(look: Look, fine: boolean): BufferGeometry {
  const pose = scooterPose(), tint = new Color(), at = new Matrix4(), one = new Vector3(1, 1, 1);
  const pieces = partsOf(look, true).map(({ part, shape, color }) => {
    const g = shapeOf(shape, fine).applyMatrix4(at.compose(pose[part].at, pose[part].turn, one)), paint = g.getAttribute("color");
    tint.set(color);
    for (let i = 0; i < paint.count; i++) paint.setXYZ(i, paint.getX(i) * tint.r, paint.getY(i) * tint.g, paint.getZ(i) * tint.b);
    return g.index ? g.toNonIndexed() : g;
  });
  const whole = mergeGeometries(pieces);
  pieces.forEach((g) => g.dispose());
  return whole;
}
/** The same attributes for all, as one mesh holds them. */
function plain(g: BufferGeometry) {
  const flat = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "color"].includes(name)) flat.deleteAttribute(name);
  return flat;
}
/** Seen from far off, one for each paint. */
function outlines(kind: Wheeled) {
  return PAINT[kind].concat(kind === "scooter" ? PARKED : []).map((color) => {
    const b = new Batch(8);
    (kind === "scooter" ? plainScooter : plainCar)(b, color);
    return plain(b.build());
  });
}

type Models = Record<Wheeled, Group> | null;
const parkedOnes = (ride: RideRef) => scootersOf(ride.layout.village.buildings).map((p) => ({ ...p, y: groundHeight(ride.net, p.x, p.z), pitch: 0 }));

/** Everything on wheels but the trains, as one mesh of many pieces. */
function fleet(ride: RideRef, tier: Tier, models: Models) {
  const driving = ride.trains.map((t, i) => ({ t, i })).filter((d): d is { t: Train & { kind: Wheeled }; i: number } => d.t.kind !== "train"), seen = { scooter: 0, car: 0 };
  const things: { kind: Wheeled; no: number; paint: number; who: number | null; drives: { t: Train; i: number } | null; at: ReturnType<typeof parkedOnes>[number] | null }[] = [
    ...driving.map(({ t, i }) => {
      const no = seen[t.kind]++;
      return { kind: t.kind, no, paint: PAINT[t.kind][no], who: t.kind === "scooter" ? no : null, drives: { t, i }, at: null };
    }),
    ...parkedOnes(ride).map((at, k) => ({ kind: "scooter" as const, no: PAINT.scooter.length + k, paint: PARKED[k], who: null, drives: null, at })),
  ];
  const shapes = {
    far: { scooter: outlines("scooter"), car: outlines("car") }, riders: RIDERS.map((r) => plain(rider(r, tier === "high"))),
    near: models && { scooter: { body: [onePiece(models.scooter, "body")], paint: onePiece(models.scooter, "paint"), wheel: onePiece(models.scooter, "wheel") }, car: { body: [onePiece(models.car, "body"), onePiece(models.car, "glass")], paint: onePiece(models.car, "paint"), wheel: onePiece(models.car, "wheel") } },
  };
  const fine = shapes.near && (Object.fromEntries((["scooter", "car"] as const).map((k) => [k, { body: plain(mergeGeometries(shapes.near![k].body.map(plain))), paint: plain(shapes.near![k].paint), wheel: plain(shapes.near![k].wheel) }])) as Record<Wheeled, Record<"body" | "paint" | "wheel", BufferGeometry>>);
  const all = [...shapes.far.scooter, ...shapes.far.car, ...shapes.riders, ...(fine ? Object.values(fine).flatMap((f) => Object.values(f)) : [])];
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 });
  const mesh = new PieceMesh(things.length * 8, all.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, material);
  mesh.frustumCulled = false;
  mesh.sortObjects = false;
  mesh.receiveShadow = true;
  // The shadows come from the outlines, which saves most of the triangles.
  const casts = [shapes.far.scooter[0], shapes.far.car[0], plain(rider(RIDERS[0], false))], unseen = new MeshStandardMaterial({ colorWrite: false, depthWrite: false }), shadow = new PieceMesh(things.length * 2, casts.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, unseen);
  shadow.frustumCulled = false;
  shadow.sortObjects = false;
  shadow.castShadow = tier === "high";
  const outline = casts.map((g) => shadow.addGeometry(g)), cast = (k: number) => {
    const id = shadow.addInstance(outline[k]);
    shadow.setVisibleAt(id, false);
    return id;
  };
  const ids = new Map(all.map((g) => [g, mesh.addGeometry(g)])), tint = new Color(), local = new Matrix4();
  const put = (g: BufferGeometry, color?: number) => {
    const id = mesh.addInstance(ids.get(g)!);
    mesh.setColorAt(id, tint.set(color ?? 0xffffff));
    mesh.setVisibleAt(id, false);
    return id;
  };
  const set = things.map((thing) => {
    const f = fine?.[thing.kind];
    return { ...thing, shadows: [cast(thing.kind === "car" ? 1 : 0), ...(thing.who === null ? [] : [cast(2)])], far: put(shapes.far[thing.kind][thing.no]), rider: thing.who === null ? null : put(shapes.riders[thing.who]), body: f ? [put(f.body), put(f.paint, thing.paint)] : [], wheels: f ? WHEELS[thing.kind].map(([x, z]) => ({ x, z, id: put(f.wheel) })) : [] };
  });
  [...all, casts[2]].forEach((g) => g.dispose());
  // Without shadows a soft dark patch keeps the wheels on the road.
  const blot = new MeshBasicMaterial({ map: glowTexture(), color: 0x2b2320, transparent: true, opacity: 0.6, depthWrite: false }), shade = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.04, 0), blot, things.length), size = new Vector3();
  shade.frustumCulled = false;

  const root = new Matrix4();
  const draw = (camera: Camera) => {
    let n = 0, patches = 0, darkens = 0;
    for (const v of set) {
      const at = v.drives ? ride.cars[v.drives.i]?.[0] : v.at, far = at ? distanceInView(camera, at, 6) : Infinity, shown = far < GONE[tier], close = shown && v.body.length > 0 && far < NEAR[tier];
      mesh.setVisibleAt(v.far, shown && !close);
      if (v.rider !== null) mesh.setVisibleAt(v.rider, shown);
      const dark = tier === "high" && far < 45;
      for (const id of v.shadows) shadow.setVisibleAt(id, dark);
      for (const id of v.body) mesh.setVisibleAt(id, close);
      for (const w of v.wheels) mesh.setVisibleAt(w.id, close);
      if (!shown || !at) continue;
      n++;
      standAt(root, at);
      // Parked on its stand, it leans a little.
      if (!v.drives) root.multiply(local.makeRotationZ(0.1));
      mesh.setMatrixAt(v.far, root);
      if (v.rider !== null) mesh.setMatrixAt(v.rider, root);
      if (dark) for (const id of v.shadows) shadow.setMatrixAt(id, root);
      if (dark) darkens++;
      for (const id of v.body) mesh.setMatrixAt(id, root);
      const { wheel } = FORM[v.kind], turn = v.drives ? (v.drives.t.s / wheel) % (Math.PI * 2) : 0;
      for (const { x, z, id } of v.wheels) mesh.setMatrixAt(id, local.makeRotationX(turn).setPosition(x, wheel, z).premultiply(root));
      if (tier === "low" && far < 42) shade.setMatrixAt(patches++, local.makeScale(...size.set(v.kind === "car" ? 3 : 1.3, 1, v.kind === "car" ? 5.4 : 2.8).toArray()).premultiply(root));
    }
    mesh.visible = n > 0;
    shadow.visible = darkens > 0;
    shade.count = patches;
    shade.visible = patches > 0;
    shade.instanceMatrix.needsUpdate = true;
  };
  return { mesh, shadow, shade, draw, all: [material, mesh, unseen, shadow, blot, shade.geometry, shade] };
}

function Fleet({ ride, tier, models }: { ride: RideRef; tier: Tier; models: Models }) {
  const m = useMemo(() => fleet(ride, tier, models), [ride, tier, models]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(camera));
  return <><primitive object={m.mesh} /><primitive object={m.shadow} /><primitive object={m.shade} /></>;
}
function Fine({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const scooter = useModel("/models/scooter.glb"), car = useModel("/models/car.glb"), models = useMemo(() => ({ scooter, car }), [scooter, car]);
  return <Fleet ride={ride} tier={tier} models={models} />;
}

/** Scooters with their riders, cars, and the scooters parked in the village. */
export function Vehicles({ ride, tier }: { ride: RideRef; tier: Tier }) {
  useEffect(() => {
    if (tier === "low") lighten(ride);
  }, [ride, tier]);
  return (
    <ModelBoundary standIn={<Fleet ride={ride} tier={tier} models={null} />}>
      <Fine ride={ride} tier={tier} />
    </ModelBoundary>
  );
}
