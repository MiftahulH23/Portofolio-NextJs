import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput } from "@/world/bike";
import { asleep, createAreaTracker, hears, type Life, stepLife, stepShow, workshopStore } from "@/world/workshop/areas";
import { rideHeight } from "@/world/workshop/island";
import { machineSolids } from "@/world/workshop/machines";
import { createLayout, type Layout } from "@/world/workshop/layout";
import type { AreaKey, RoadNet } from "@/world/workshop/net";
import { createRide, type RideState, stepRide } from "@/world/workshop/ride";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef { net: RoadNet; layout: Layout; state: RideState; life: Life; show: Life; played: Set<AreaKey>; tracker: ReturnType<typeof createAreaTracker> }

export function createRideRef(): RideRef {
  const { net, state } = createRide();
  return { net, state, layout: createLayout(net, machineSolids(en)), life: asleep(), show: asleep(), played: new Set(), tracker: createAreaTracker() };
}

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  ride.state = stepRide(ride.net, ride.layout.obstacles, ride.state, input, dt);
  const { x, z } = ride.state.bike;
  const step = Math.min(dt, BIKE.maxDt);
  ride.life = stepLife(ride.life, x, z, step);
  ride.show = stepShow(ride.show, step);
  const entered = ride.tracker.update(x, z);
  if (entered) workshopStore.enterGate(entered);
}

/** The bell: starts the show of the machine nearby, and tells whether there is one. A show under way is left to finish. */
export function ring(ride: RideRef): boolean {
  const key = hears(ride.state.bike.x, ride.state.bike.z);
  if (!key) return false;
  ride.played.add(key);
  if (!ride.show[key]) ride.show = { ...ride.show, [key]: 1 };
  return true;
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
