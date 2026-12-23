"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Light, type Material, Mesh, Sprite } from "three";
import type { BikeState } from "@/world/bike";
import { bikeInput } from "@/world/input";
import type { Tier } from "@/world/store";
import { applyBikePose, createBikeModel } from "../world/models/bike";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { fuse } from "./instances";
import { ModelBoundary } from "./ModelBoundary";
import { useCharacter } from "./character/Character";
import { ridePose } from "./character/poses";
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

/** The main character in the saddle. */
function MainRider({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const rider = useCharacter(tier);
  useLayoutEffect(() => rider.helmet(true), [rider]);
  useFrame(() => {
    const { bike: b } = ride.state;
    rider.pose(ridePose(b.crank, b.v, bikeInput.gas, b.steer * STEER));
  });
  return <primitive object={rider.group} />;
}

/** The rider built in code, until the character is there and if it can't be loaded. */
function PlainRider({ ride }: { ride: RideRef }) {
  const rider = useMemo(() => createRider(), []);
  useDisposeOnChange(useMemo(() => [rider], [rider]));
  useFrame(() => {
    const { bike: b } = ride.state;
    rider.pose(b.crank, b.v, bikeInput.gas, b.steer * STEER);
  });
  return <primitive object={rider.group} />;
}

function DetailedBike({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const model = useModel(URL);
  const bike = useMemo(() => assemble(model), [model]);
  useDisposeOnChange(bike.all);
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    const { bike: b } = ride.state;
    if (group.current) stand(group.current, ride);
    bike.pose(b, Math.min(dt, MAX_DT));
  });
  return (
    <group ref={group}>
      <primitive object={bike.model} />
      <ModelBoundary standIn={<PlainRider ride={ride} />}>
        <MainRider ride={ride} tier={tier} />
      </ModelBoundary>
    </group>
  );
}

/** The bike built in code, without its headlight and glow, which only slow the first seconds down. */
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
    applyBikePose(model, ride.state.bike, bikeInput, true, Math.min(dt, MAX_DT));
    stand(model.group, ride);
  });
  return <primitive object={model.group} />;
}

export function WorkshopBike({ ride, tier }: { ride: RideRef; tier: Tier }) {
  return (
    <>
      <ModelBoundary standIn={<SimpleBike ride={ride} />}>
        <DetailedBike ride={ride} tier={tier} />
      </ModelBoundary>
      <SoftShadow ride={ride} tier={tier} />
    </>
  );
}
