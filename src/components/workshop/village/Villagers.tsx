"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type Camera, Color, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { smoothstep } from "@/world/workshop/island";
import { GREETS, type Villager } from "@/world/workshop/villagers";
import { glowTexture } from "../../world/painters/signs";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { blend, directPose, type Pose, sitPose, standPose, walkPose, wavePose, workPose } from "../character/poses";
import { PieceMesh } from "../PieceMesh";
import type { RideRef } from "../ride-ref";
import { distanceInView } from "../traffic/many";
import { LOOKS, partsOf, roomIn, SHAPES, shapeOf } from "./people";

/** Nearer than this in full detail; further than `gone` nobody is drawn. */
const FINE: Record<Tier, number> = { high: 19, low: 12 }, GONE: Record<Tier, number> = { high: 90, low: 55 };
const UP = new Vector3(0, 1, 0);

function poseOf(v: Villager, seconds: number, still: boolean): Pose {
  const rest = v.does === "sit" ? sitPose(seconds) : standPose(seconds), moving = still ? 0 : Math.min(1, v.v / 0.6);
  let pose = moving === 0 ? rest : moving === 1 ? walkPose(v.phase, v.v) : blend(rest, walkPose(v.phase, v.v), moving);
  if (v.does === "work" || v.does === "direct") {
    // Straightens up, or lets the arms down, for whoever comes to talk.
    const busy = v.does === "work" ? workPose(seconds) : directPose(seconds), up = smoothstep(0, 1, v.rests);
    pose = up === 0 ? busy : blend(busy, rest, up);
  }
  if (v.greet > 0 && !still) pose = wavePose(pose, 1 - v.greet / GREETS);
  pose.head.turn.premultiply(new Quaternion().setFromAxisAngle(UP, v.turn));
  return pose;
}

/** Everybody as one mesh of many pieces, each piece moved by the pose of whom it belongs to. */
function crowd(villagers: readonly Villager[], tier: Tier) {
  const shapes = SHAPES.map((name) => ({ name, fine: shapeOf(name, true), plain: shapeOf(name, false) })), dressed = villagers.map((v) => ({ v, look: LOOKS[v.look], pieces: partsOf(LOOKS[v.look], v.does === "sit") }));
  const all = shapes.flatMap((s) => [s.fine, s.plain]), sum = (count: (g: (typeof all)[number]) => number) => all.reduce((n, g) => n + count(g), 0);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const mesh = new PieceMesh(dressed.reduce((n, d) => n + d.pieces.length, 0), sum((g) => g.getAttribute("position").count), sum((g) => g.index!.count), material);
  mesh.frustumCulled = false;
  mesh.sortObjects = false;
  mesh.castShadow = tier === "high";
  mesh.receiveShadow = true;
  const ids = new Map(shapes.map((s) => [s.name, { fine: mesh.addGeometry(s.fine), plain: mesh.addGeometry(s.plain) }]));
  all.forEach((g) => g.dispose());
  const tint = new Color(), people = dressed.map(({ v, look, pieces }) => ({
    v, look, shown: true, detailed: true,
    pieces: pieces.map((p) => {
      const id = ids.get(p.shape)!, at = mesh.addInstance(id.fine);
      mesh.setColorAt(at, tint.set(p.color));
      return { ...p, id, at };
    }),
  }));
  const blotMap = glowTexture(), blot = new MeshBasicMaterial({ map: blotMap, color: 0x2b2320, transparent: true, opacity: 0.55, depthWrite: false }), shade = new InstancedMesh(new PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), blot, villagers.length);
  shade.frustumCulled = false;

  const root = new Matrix4(), piece = new Matrix4(), size = new Vector3(), at = new Vector3(), turned = new Quaternion();
  const draw = (camera: Camera, seconds: number, still: boolean) => {
    let n = 0;
    people.forEach((p, i) => {
      const { v, look } = p, far = distanceInView(camera, v, 2), shown = far < GONE[tier], detailed = far < FINE[tier];
      if (shown !== p.shown) for (const { at: k } of p.pieces) mesh.setVisibleAt(k, shown);
      p.shown = shown;
      if (!shown) return;
      if (detailed !== p.detailed) for (const { at: k, id } of p.pieces) mesh.setGeometryIdAt(k, detailed ? id.fine : id.plain);
      p.detailed = detailed;
      const pose = poseOf(v, still ? i : seconds + i * 7.3, still), h = look.height;
      // Someone seated keeps to the height of the bench.
      root.compose(at.set(v.x, v.y, v.z), turned.setFromAxisAngle(UP, v.heading), size.set(h, v.does === "sit" ? 1 : h, h));
      const spread = Math.abs(pose.foot_l.at.z - pose.foot_r.at.z);
      for (const { part, shape, at: k } of p.pieces) {
        size.set(1, 1, roomIn(shape, spread));
        mesh.setMatrixAt(k, piece.compose(pose[part].at, pose[part].turn, size).premultiply(root));
      }
      shade.setMatrixAt(n++, piece.makeTranslation(v.x, v.y + 0.05, v.z));
    });
    mesh.visible = n > 0;
    shade.count = n;
    shade.visible = n > 0;
    shade.instanceMatrix.needsUpdate = true;
  };
  return { mesh, shade, draw, all: [material, mesh, blot, shade.geometry, shade] };
}

const calm = (ride: RideRef, on: boolean) => void (ride.calm = on);

/** The people of the village. */
export function Villagers({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const still = usePrefersReducedMotion(), m = useMemo(() => crowd(ride.villagers, tier), [ride, tier]);
  useDisposeOnChange(m.all);
  useEffect(() => calm(ride, still), [ride, still]);
  useFrame(({ camera, clock }) => m.draw(camera, clock.elapsedTime, still));
  return <><primitive object={m.mesh} /><primitive object={m.shade} /></>;
}
