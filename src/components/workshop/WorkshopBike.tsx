"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CylinderGeometry, type Group, Light, type Material, Mesh, MeshStandardMaterial, Sprite, Vector3 } from "three";
import type { BikeState } from "@/world/bike";
import { bikeInput } from "@/world/input";
import type { Tier } from "@/world/store";
import { applyBikePose, createBikeModel } from "../world/models/bike";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { fuse } from "./instances";
import { ModelBoundary } from "./ModelBoundary";
import { MainFigure, PlainFigure, setVisible, SimpleFigure, STEER } from "./character/MainFigure";
import { type RideRef, stand } from "./ride-ref";
import { FootShadow, SoftShadow } from "./SoftShadow";
import { useModel } from "./useModel";

const URL = "/models/bike.glb";
const WHEEL_RADIUS = 0.46, MAX_DT = 1 / 30;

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

/** From under the pedals to the ground on the left, with the bike leaning on it. */
function createStand() {
  const top = new Vector3(0.05, 0.32, -0.12), foot = new Vector3(0.27, 0.04, -0.2), along = foot.clone().sub(top);
  const mesh = new Mesh(new CylinderGeometry(0.014, 0.014, along.length(), 8), new MeshStandardMaterial({ color: 0x4b4a4c, roughness: 0.45, metalness: 0.6 }));
  mesh.position.copy(top).addScaledVector(along, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), along.normalize());
  mesh.visible = false;
  return mesh;
}

function DetailedBike({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const model = useModel(URL);
  const bike = useMemo(() => assemble(model), [model]);
  useDisposeOnChange(bike.all);
  const leg = useMemo(() => createStand(), []);
  useDisposeOnChange(useMemo(() => [leg.geometry, leg.material as Material], [leg]));
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    const { bike: b } = ride.state;
    setVisible(leg, ride.walk !== null);
    if (group.current) stand(group.current, ride);
    bike.pose(b, Math.min(dt, MAX_DT));
  });
  return (
    <>
      <group ref={group}>
        <primitive object={bike.model} />
        <primitive object={leg} />
      </group>
      <ModelBoundary standIn={<PlainFigure ride={ride} />}>
        <MainFigure ride={ride} tier={tier} />
      </ModelBoundary>
    </>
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
    setVisible(model.rider, ride.walk === null);
  });
  return (
    <>
      <primitive object={model.group} />
      <SimpleFigure ride={ride} />
    </>
  );
}

export function WorkshopBike({ ride, tier }: { ride: RideRef; tier: Tier }) {
  return (
    <>
      <ModelBoundary standIn={<SimpleBike ride={ride} />}>
        <DetailedBike ride={ride} tier={tier} />
      </ModelBoundary>
      <SoftShadow ride={ride} tier={tier} />
      <FootShadow ride={ride} />
    </>
  );
}
