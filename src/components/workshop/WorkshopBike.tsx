"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Light, type Material, Mesh, Sprite } from "three";
import type { BikeState } from "@/world/bike";
import { getRuntime } from "@/world/runtime";
import type { Tier } from "@/world/store";
import { applyBikePose, createBikeModel } from "../world/models/bike";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { fuse } from "./instances";
import { ModelBoundary } from "./ModelBoundary";
import { createRider } from "./Rider";
import { type RideRef, stand } from "./ride-ref";
import { SoftShadow } from "./SoftShadow";
import { useModel } from "./useModel";

const URL = "/models/bike.glb";
const WHEEL_RADIUS = 0.46, STEER = 0.35, MAX_DT = 1 / 30;

function assemble(source: Group) {
  const { model, all } = fuse(source, ["frame", "fork", "wheel_front", "wheel_rear", "crank"]);
  const node = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`bike model has no "${name}"`);
    return found;
  };
  const fork = node("fork"), front = node("wheel_front"), rear = node("wheel_rear"), crank = node("crank");
  return {
    model, all,
    pose(bike: BikeState, dt: number) {
      fork.rotation.y = bike.steer * STEER;
      front.rotation.x += (bike.v * dt) / WHEEL_RADIUS;
      rear.rotation.x = front.rotation.x;
      crank.rotation.x = bike.crank;
    },
  };
}

function DetailedBike({ ride }: { ride: RideRef }) {
  const model = useModel(URL);
  const bike = useMemo(() => assemble(model), [model]);
  useDisposeOnChange(bike.all);
  const rider = useMemo(() => createRider(), []);
  useDisposeOnChange(useMemo(() => [rider], [rider]));
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    const { bike: b } = ride.state;
    if (group.current) stand(group.current, ride);
    bike.pose(b, Math.min(dt, MAX_DT));
    rider.pose(b.crank, b.v, getRuntime().input.gas, b.steer * STEER);
  });
  return (
    <group ref={group}>
      <primitive object={bike.model} />
      <primitive object={rider.group} />
    </group>
  );
}

/** The city's bike without its headlight and glow: by day they do nothing but slow the first seconds down. */
function plainBike() {
  const model = createBikeModel();
  model.group.traverse((o) => {
    if (o instanceof Light || o instanceof Sprite) o.visible = false;
  });
  return model;
}

function dropBike(group: Group) {
  group.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Sprite)) return;
    o.geometry.dispose();
    (o.material as Material).dispose();
  });
}

function SimpleBike({ ride }: { ride: RideRef }) {
  const model = useMemo(() => plainBike(), []);
  useDisposeOnChange(useMemo(() => [{ dispose: () => dropBike(model.group) }], [model]));
  useFrame((_, dt) => {
    applyBikePose(model, ride.state.bike, getRuntime().input, true, Math.min(dt, MAX_DT));
    stand(model.group, ride);
  });
  return <primitive object={model.group} />;
}

export function WorkshopBike({ ride, tier }: { ride: RideRef; tier: Tier }) {
  return (
    <>
      <ModelBoundary standIn={<SimpleBike ride={ride} />}>
        <DetailedBike ride={ride} />
      </ModelBoundary>
      <SoftShadow ride={ride} tier={tier} />
    </>
  );
}
