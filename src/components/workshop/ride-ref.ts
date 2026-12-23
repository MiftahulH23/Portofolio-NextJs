import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput } from "@/world/bike";
import { asleep, createAreaTracker, hears, type Life, stepLife, stepShow, workshopStore } from "@/world/workshop/areas";
import { rideHeight } from "@/world/workshop/island";
import { createLayout, type Layout } from "@/world/workshop/layout";
import { machineSolids } from "@/world/workshop/machines";
import type { AreaKey, RoadNet } from "@/world/workshop/net";
import { type Best, createBest } from "@/world/workshop/race/best";
import { atStart, START_POSE } from "@/world/workshop/race/course";
import { allowed, type Race, startRace, stepRace } from "@/world/workshop/race/race";
import { createRide, type RideState, stepRide } from "@/world/workshop/ride";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef {
  net: RoadNet; layout: Layout; state: RideState; life: Life; show: Life;
  /** Machines whose bell has been rung. */
  played: Set<AreaKey>;
  race: Race | null; best: Best;
  /** Sprinting right now. */
  sprinting: boolean;
  tracker: ReturnType<typeof createAreaTracker>;
}

export function createRideRef(): RideRef {
  const { net, state } = createRide();
  return {
    net, state, layout: createLayout(net, machineSolids(en)), life: asleep(), show: asleep(), played: new Set(),
    race: null, best: createBest(() => window.localStorage), sprinting: false, tracker: createAreaTracker(),
  };
}

export const racing = ({ race }: RideRef) => race !== null && race.phase !== "over";

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  const keys = allowed(ride.race, input), on = racing(ride);
  ride.state = stepRide(ride.net, ride.layout.obstacles, ride.state, keys, dt, on);
  const { bike: { x, z, heading, v }, y, air } = ride.state, step = Math.min(dt, BIKE.maxDt);
  ride.sprinting = keys.boost && keys.gas && v > 2;
  ride.race = stepRace(ride.race, { x, y, z, heading, air, sprinting: ride.sprinting }, dt, ride.best);
  ride.life = stepLife(ride.life, x, z, step);
  ride.show = stepShow(ride.show, step);
  const entered = ride.tracker.update(x, z);
  if (!entered) return;
  workshopStore.enterGate(entered);
  // The visit counts, but a card would cover the road.
  if (on) workshopStore.closeCard();
}

export function beginRace(ride: RideRef) {
  teleport(ride, START_POSE.x, START_POSE.z, START_POSE.heading);
  ride.race = startRace();
  workshopStore.closeCard();
}
/** Gives a race up, or puts its result away. */
export const endRace = (ride: RideRef) => void (ride.race = null);

/** The bell: calls the race at the start line, or starts the show of the machine nearby. Tells what it did. */
export function ring(ride: RideRef): "race" | "show" | null {
  if (racing(ride)) return null;
  const { x, z } = ride.state.bike;
  if (atStart(x, z)) {
    beginRace(ride);
    return "race";
  }
  const key = hears(x, z);
  if (!key) return null;
  ride.played.add(key);
  // A show under way is left to finish.
  if (!ride.show[key]) ride.show = { ...ride.show, [key]: 1 };
  return "show";
}

export function teleport(ride: RideRef, x: number, z: number, heading: number) {
  ride.state = { ...ride.state, y: rideHeight(ride.net, x, z), air: 0, rise: 0, bike: { ...ride.state.bike, x, z, heading, v: 0, steer: 0, lean: 0 } };
}

/** Heading first, then the slope, then the lean, so the bike always tips around its own axes. */
export function stand(group: Object3D, { state }: RideRef) {
  group.rotation.order = "YXZ";
  group.position.set(state.bike.x, state.y, state.bike.z);
  group.rotation.set(state.pitch, state.bike.heading, state.bike.lean);
}
