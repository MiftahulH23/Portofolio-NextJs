"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { type BufferGeometry, type Camera, Color, Matrix4, MeshStandardMaterial, Vector3 } from "three";
import type { Tier } from "@/world/store";
import { AREAS } from "@/world/workshop/net";
import { robotAt } from "@/world/workshop/traffic/robots";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { nodeOf, onePiece } from "../instances";
import { ModelBoundary } from "../ModelBoundary";
import type { RideRef } from "../ride-ref";
import { DARK_WOOD, GREEN } from "../shapes";
import { useModel } from "../useModel";
import { distanceInView, filler, standAt } from "./many";

/** Further off a robot is too small to matter. */
const SHOWN: Record<Tier, number> = { high: 75, low: 45 };
const LAMP = 0xfff1c9, BLINKS = 2.6, SHADED = 22, FOOT = new Vector3(0, 0.6, -0.22);

/** `shapes` are its body and the lantern on its mast, which stands at `foot`; the shapes are disposed here. */
function Herd({ ride, tier, shapes, foot }: { ride: RideRef; tier: Tier; shapes: readonly [BufferGeometry, BufferGeometry]; foot: Vector3 }) {
  const m = useMemo(() => {
    const look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }), [body, lantern] = shapes.map((g) => filler(g, look, AREAS.length)), at = new Matrix4(), turn = new Matrix4(), color = new Color();
    const draw = (camera: Camera) => {
      body.clear();
      lantern.clear();
      let nearest = Infinity;
      for (const r of ride.robots) {
        const p = robotAt(r), far = distanceInView(camera, p);
        if (far > SHOWN[tier]) continue;
        nearest = Math.min(nearest, far);
        body.add(standAt(at, p));
        // The lamp glows brighter than white, so dimming it reads as a blink.
        lantern.mesh.setColorAt(lantern.mesh.count, color.setScalar(r.greet > 0 && (r.greet * BLINKS) % 1 > 0.5 ? 0.12 : 1));
        lantern.add(at.multiply(turn.makeRotationY(r.look).setPosition(foot)));
      }
      if (lantern.mesh.instanceColor) lantern.mesh.instanceColor.needsUpdate = true;
      body.mesh.castShadow = tier === "high" && nearest < SHADED;
      body.done();
      lantern.done();
    };
    return { meshes: [body.mesh, lantern.mesh], draw, all: [look, ...shapes, body.mesh, lantern.mesh] };
  }, [ride, tier, shapes, foot]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.draw(camera));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

function Plain({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const shapes = useMemo(() => [new Batch(6).box(GREEN, [0.6, 0.35, 0.78], [0, 0.4, 0]).box(DARK_WOOD, [0.62, 0.2, 0.7], [0, 0.12, 0]).build(), new Batch(6).box(DARK_WOOD, [0.04, 0.35, 0.04], [0, 0.17, 0]).box(LAMP, [0.15, 0.2, 0.15], [0, 0.42, 0]).build()] as const, []);
  return <Herd ride={ride} tier={tier} shapes={shapes} foot={FOOT} />;
}
function Fine({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const model = useModel("/models/courier-robot.glb");
  const m = useMemo(() => ({ shapes: [onePiece(model, "body"), onePiece(model, "lantern")] as const, foot: nodeOf(model, "lantern").position }), [model]);
  return <Herd ride={ride} tier={tier} shapes={m.shapes} foot={m.foot} />;
}

export function Robots({ ride, tier }: { ride: RideRef; tier: Tier }) {
  return <ModelBoundary standIn={<Plain ride={ride} tier={tier} />}><Fine ride={ride} tier={tier} /></ModelBoundary>;
}
