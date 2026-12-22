"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { BikeState } from "@/world/bike";
import { getRuntime } from "@/world/runtime";
import type { Tier } from "@/world/store";
import { applyBikePose, createBikeModel } from "../world/models/bike";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { ModelBoundary } from "./ModelBoundary";
import { createRider } from "./Rider";
import { type SliceRef, stand } from "./slice-ref";
import { SoftShadow } from "./SoftShadow";
import { useModel } from "./useModel";

const URL = "/models/bike.glb";
const WHEEL_RADIUS = 0.46, STEER = 0.35, MAX_DT = 1 / 30;

function assemble(model: Group) {
  const node = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`bike model has no "${name}"`);
    return found;
  };
  const rider = createRider();
  model.add(rider.group);
  const fork = node("fork"), front = node("wheel_front"), rear = node("wheel_rear"), crank = node("crank");
  return {
    model,
    dispose: rider.dispose,
    pose(bike: BikeState, gas: boolean, dt: number) {
      fork.rotation.y = bike.steer * STEER;
      front.rotation.x += (bike.v * dt) / WHEEL_RADIUS;
      rear.rotation.x = front.rotation.x;
      crank.rotation.x = bike.crank;
      rider.pose(bike.crank, bike.v, gas, fork.rotation.y);
    },
  };
}

function DetailedBike({ slice }: { slice: SliceRef }) {
  const model = useModel(URL);
  const bike = useMemo(() => assemble(model), [model]);
  useDisposeOnChange(useMemo(() => [bike], [bike]));
  useFrame((_, dt) => {
    stand(bike.model, slice);
    bike.pose(slice.state.bike, getRuntime().input.gas, Math.min(dt, MAX_DT));
  });
  return <primitive object={bike.model} />;
}

function SimpleBike({ slice }: { slice: SliceRef }) {
  const model = useMemo(() => createBikeModel(), []);
  useFrame((_, dt) => {
    applyBikePose(model, slice.state.bike, getRuntime().input, true, Math.min(dt, MAX_DT));
    stand(model.group, slice);
  });
  return <primitive object={model.group} />;
}

export function WorkshopBike({ slice, tier }: { slice: SliceRef; tier: Tier }) {
  return (
    <>
      <ModelBoundary standIn={<SimpleBike slice={slice} />}>
        <DetailedBike slice={slice} />
      </ModelBoundary>
      <SoftShadow slice={slice} tier={tier} />
    </>
  );
}
