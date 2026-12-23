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
import { createRivals, jostle, type LevelKey, progressOf, type Rival, stepRivals } from "@/world/workshop/race/rivals";
import { createSettings, type Settings } from "@/world/workshop/race/settings";
import { allowed, type Race, startRace, stepRace } from "@/world/workshop/race/race";
import { createRide, type RideState, stepRide } from "@/world/workshop/ride";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef {
  net: RoadNet; layout: Layout; state: RideState; life: Life; show: Life;
  /** Machines whose bell has been rung. */
  played: Set<AreaKey>;
  race: Race | null;
  /** The record of the chosen level. */
  best: Best;
  settings: Settings; rivals: Rival[];
  /** How far along the course, in points of the way round. */
  along: number;
  /** Sprinting right now. */
  sprinting: boolean;
  tracker: ReturnType<typeof createAreaTracker>;
}

const shelf = () => window.localStorage;

export function createRideRef(): RideRef {
  const { net, state } = createRide(), settings = createSettings(shelf);
  return {
    net, state, layout: createLayout(net, machineSolids(en)), life: asleep(), show: asleep(), played: new Set(),
    race: null, best: createBest(shelf, settings.get().level), settings, rivals: [], along: 0, sprinting: false, tracker: createAreaTracker(),
  };
}

export const racing = ({ race }: RideRef) => race !== null && race.phase !== "over";

/** Moves the rivals, and lets everybody bump into each other. */
function race(ride: RideRef, dt: number) {
  const { net, layout, state } = ride, rivals = stepRivals(net, layout.obstacles, ride.rivals, state, dt), [me, ...others] = jostle([state, ...rivals.map((r) => r.ride)]);
  ride.state = me;
  ride.rivals = rivals.map((r, i) => ({ ...r, ride: others[i] }));
  if (ride.race?.phase === "running") ride.along = progressOf(me.bike, ride.race.next, ride.along);
}

export function chooseLevel(ride: RideRef, level: LevelKey) {
  ride.settings.set({ level });
  ride.best = createBest(shelf, level);
}

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  const keys = allowed(ride.race, input), on = racing(ride);
  ride.state = stepRide(ride.net, ride.layout.obstacles, ride.state, keys, dt, on);
  if (ride.rivals.length) race(ride, dt);
  const { bike: { x, z, heading, v }, y, air } = ride.state, step = Math.min(dt, BIKE.maxDt);
  ride.sprinting = keys.boost && keys.gas && v > 2;
  const ahead = ride.rivals.filter((r) => r.finished !== null).length;
  ride.race = stepRace(ride.race, { x, y, z, heading, air, sprinting: ride.sprinting, ahead }, dt, ride.best);
  if (on && ride.race?.phase === "over") ride.settings.finished(ride.settings.get().level, ride.race.place);
  if (!ride.race) ride.rivals = [];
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
  ride.rivals = createRivals(ride.settings.get().level, Math.floor(Math.random() * 1e6));
  ride.along = 0;
  workshopStore.closeCard();
}
/** Gives a race up, or puts its result away. */
export function endRace(ride: RideRef) {
  ride.race = null;
  ride.rivals = [];
}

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
