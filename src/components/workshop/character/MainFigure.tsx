"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleGeometry, Group, type Material, Mesh, MeshStandardMaterial, type Object3D, SphereGeometry } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { bikeInput } from "@/world/input";
import type { Tier } from "@/world/store";
import { smoothstep } from "@/world/workshop/island";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { createRider } from "../Rider";
import { type RideRef, stand } from "../ride-ref";
import { useCharacter } from "./Character";
import { blend, type Pose, ridePose, standPose, walkPose, wavePose } from "./poses";

export const STEER = 0.35;
/** Seconds to swing a leg over, how high the hips go for it, and a distance that no step covers. */
const SWING = 0.4, BANK = 0.022, OVER = 0.22, JUMP = 5;

export const setVisible = (o: Object3D, on: boolean) => void (o.visible = on);
const raise = (o: Object3D, by: number) => void (o.position.y += by);

function riding({ state: { bike: b } }: RideRef) {
  return ridePose(b.crank, b.v, bikeInput.gas, b.steer * STEER);
}
function onFoot({ walk, wave }: RideRef, seconds: number): Pose {
  const v = walk?.v ?? 0, still = standPose(seconds), moving = Math.min(1, Math.abs(v) / 0.8);
  const pose = moving === 0 ? still : moving === 1 ? walkPose(walk!.phase, v) : blend(still, walkPose(walk!.phase, v), moving);
  return wave > 0 ? wavePose(pose, 1 - wave) : pose;
}

/** The main character: in the saddle, on foot, or on the way from one to the other. */
export function MainFigure({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const figure = useCharacter(tier), still = usePrefersReducedMotion();
  // 1 in the saddle, 0 on foot.
  const seat = useRef(1), saddle = useMemo(() => new Group(), []), foot = useMemo(() => new Group(), []), bank = useRef({ heading: 0, now: 0 });
  useLayoutEffect(() => figure.helmet(seat.current > 0.5), [figure]);
  useFrame(({ clock }, dt) => {
    const { walk } = ride, was = seat.current, to = walk ? 0 : 1, at = figure.group;
    stand(saddle, ride);
    if (walk) {
      foot.position.set(walk.x, walk.y, walk.z);
      // Leans into a turn, the more the faster.
      const b = bank.current, turning = dt > 0 ? Math.min(3, Math.max(-3, (walk.heading - b.heading) / dt)) : 0;
      b.now += (-turning * walk.v * BANK * (still ? 0 : 1) - b.now) * Math.min(1, dt * 7);
      b.heading = walk.heading;
      foot.rotation.set(0, walk.heading, b.now, "YXZ");
    }
    const now = still || saddle.position.distanceTo(foot.position) > JUMP ? to : was + Math.sign(to - was) * Math.min(Math.abs(to - was), Math.min(dt, 0.1) / SWING);
    seat.current = now;
    if (now > 0.5 !== was > 0.5) figure.helmet(now > 0.5);
    if (now === 1 || now === 0) {
      at.position.copy((now ? saddle : foot).position);
      at.quaternion.copy((now ? saddle : foot).quaternion);
      figure.pose(now ? riding(ride) : onFoot(ride, clock.elapsedTime));
      return;
    }
    const t = smoothstep(0, 1, now);
    at.position.lerpVectors(foot.position, saddle.position, t);
    raise(at, Math.sin(Math.PI * t) * OVER);
    at.quaternion.slerpQuaternions(foot.quaternion, saddle.quaternion, t);
    figure.pose(blend(onFoot(ride, clock.elapsedTime), riding(ride), t));
  });
  return <primitive object={figure.group} />;
}

/** A stand-in on foot, for as long as there is no character. */
export function SimpleFigure({ ride }: { ride: RideRef }) {
  const figure = useMemo(() => {
    const body = new Mesh(new CapsuleGeometry(0.2, 1.2, 4, 12), new MeshStandardMaterial({ color: 0xb8a47c })), head = new Mesh(new SphereGeometry(0.16, 14, 10), new MeshStandardMaterial({ color: 0xc48f6c }));
    body.position.y = 0.8;
    head.position.y = 1.8;
    const group = new Group();
    group.add(body, head);
    group.visible = false;
    return { group, parts: [body, head] };
  }, []);
  useDisposeOnChange(useMemo(() => figure.parts.flatMap((m) => [m.geometry, m.material as Material]), [figure]));
  useFrame(() => {
    const { walk } = ride;
    setVisible(figure.group, walk !== null);
    if (!walk) return;
    figure.group.position.set(walk.x, walk.y, walk.z);
    figure.group.rotation.set(0, walk.heading, 0);
  });
  return <primitive object={figure.group} />;
}

/** The rider built in code, until the character is there and if it can't be loaded. */
export function PlainFigure({ ride }: { ride: RideRef }) {
  const rider = useMemo(() => createRider(), []);
  useDisposeOnChange(useMemo(() => [rider], [rider]));
  useFrame(() => {
    const { bike: b } = ride.state;
    setVisible(rider.group, !ride.walk);
    stand(rider.group, ride);
    rider.pose(b.crank, b.v, bikeInput.gas, b.steer * STEER);
  });
  return (
    <>
      <primitive object={rider.group} />
      <SimpleFigure ride={ride} />
    </>
  );
}
