import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput } from "@/world/bike";
import { asleep, createAreaTracker, type Life, stepLife, workshopStore } from "@/world/workshop/areas";
import { rideHeight } from "@/world/workshop/island";
import { machineSolids } from "@/world/workshop/machines";
import { createLayout, type Layout } from "@/world/workshop/layout";
import type { RoadNet } from "@/world/workshop/net";
import { createRide, type RideState, stepRide } from "@/world/workshop/ride";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef { net: RoadNet; layout: Layout; state: RideState; life: Life; tracker: ReturnType<typeof createAreaTracker> }

export function createRideRef(): RideRef {
  const { net, state } = createRide();
  return { net, state, layout: createLayout(net, machineSolids(en)), life: asleep(), tracker: createAreaTracker() };
}

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  ride.state = stepRide(ride.net, ride.layout.obstacles, ride.state, input, dt);
  const { x, z } = ride.state.bike;
  ride.life = stepLife(ride.life, x, z, Math.min(dt, BIKE.maxDt));
  const entered = ride.tracker.update(x, z);
  if (entered) workshopStore.enterGate(entered);
}

export function teleport(ride: RideRef, x: number, z: number, heading: number) {
  ride.state = { ...ride.state, y: rideHeight(ride.net, x, z), bike: { ...ride.state.bike, x, z, heading, v: 0, steer: 0, lean: 0 } };
}

/** Heading first, then the slope, then the lean, so the bike always tips around its own axes. */
export function stand(group: Object3D, { state }: RideRef) {
  group.rotation.order = "YXZ";
  group.position.set(state.bike.x, state.y, state.bike.z);
  group.rotation.set(state.pitch, state.bike.heading, state.bike.lean);
}
