import { worldStore } from "@/world/store";
import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput } from "@/world/bike";
import { asleep, createAreaTracker, hears, type Life, stepLife, stepShow } from "@/world/workshop/areas";
import { rideHeight } from "@/world/workshop/island";
import { createLayout, type Layout } from "@/world/workshop/layout";
import { machineSolids } from "@/world/workshop/machines";
import { AREAS, type AreaKey, type RoadNet } from "@/world/workshop/net";
import { type Best, createBest } from "@/world/workshop/race/best";
import { atStart, START_POSE } from "@/world/workshop/race/course";
import { type Address, addressesOf, atPost, POST_POSE, roundOf } from "@/world/workshop/courier/addresses";
import { type Courier, delivering, startCourier, stepCourier, tired } from "@/world/workshop/courier/courier";
import { createLog, type Log } from "@/world/workshop/courier/log";
import { type FlowLevel, STATIONS } from "@/world/workshop/flow/flow";
import { createFlowLog, type FlowLog } from "@/world/workshop/flow/log";
import { atLake, FETE_SECONDS, lanternsLit, NOTICE_SECONDS } from "@/world/workshop/lanterns";
import { createRivals, jostle, type LevelKey, progressOf, type Rival, stepRivals } from "@/world/workshop/race/rivals";
import { createSettings, type Settings } from "@/world/workshop/race/settings";
import { allowed, type Race, startRace, stepRace } from "@/world/workshop/race/race";
import { createRide, MAIN_GATE, type RideState, stepRide } from "@/world/workshop/ride";
import { createRobots, hail, type Robot, robotAt, robotSolid, stepRobots } from "@/world/workshop/traffic/robots";
import { type Car, carsOf, createTrains, park, solidsOf, stepTrains, type Train } from "@/world/workshop/traffic/trains";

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
  courier: Courier | null; log: Log; addresses: Address[];
  /** Open while the puzzle at the tower is; `reached` is how many of its stations have data. */
  flow: { reached: number } | null; flowLog: FlowLog;
  /** Which of the six lanterns on the lake are lit. */
  lanterns: readonly boolean[];
  /** Seconds that a newly lit lantern is still spoken of. */
  notice: number;
  /** What is left of the celebration, 1 to 0, and whether one is waiting for the puzzle to be closed. */
  fete: number; feteDue: boolean;
  trains: Train[]; robots: Robot[];
  /** Where each train's cars are right now. */
  cars: Car[][];
  /** A train near enough to be heard rang just now. */
  rang: boolean;
  /** Sprinting right now. */
  sprinting: boolean;
  tracker: ReturnType<typeof createAreaTracker>;
}

const shelf = () => window.localStorage;

const lanternsOf = ({ settings, log, flowLog }: Pick<RideRef, "settings" | "log" | "flowLog">) => lanternsLit({ places: settings.get().places, post: log.get(), solved: flowLog.get() });

export function createRideRef(): RideRef {
  const { net, state } = createRide(), settings = createSettings(shelf), layout = createLayout(net, machineSolids(en)), log = createLog(shelf), flowLog = createFlowLog(shelf), trains = createTrains(net);
  return {
    net, state, layout, courier: null, log, flow: null, flowLog, lanterns: lanternsOf({ settings, log, flowLog }), trains, robots: createRobots(net, layout), cars: trains.map((t) => carsOf(net, t)), rang: false, notice: 0, fete: 0, feteDue: false, addresses: addressesOf(net, layout), life: asleep(), show: asleep(), played: new Set(),
    race: null, best: createBest(shelf, settings.get().level), settings, rivals: [], along: 0, sprinting: false, tracker: createAreaTracker(),
  };
}

const racing = ({ race }: RideRef) => race !== null && race.phase !== "over";
/** In the middle of a race, a delivery or the puzzle. */
const busy = (ride: RideRef) => racing(ride) || delivering(ride.courier) || ride.flow !== null;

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

/** The whole island plays: lanterns rise from the lake, and every machine puts on its show. */
function celebrate(ride: RideRef) {
  ride.fete = 1;
  ride.feteDue = false;
  ride.show = { profile: 0, skills: 1, experience: 1, projects: 1, education: 1, contact: 1 };
}
/** Notices lanterns that have just been lit, and celebrates the sixth. */
function tend(ride: RideRef, dt: number) {
  if (!ride.flow) ride.notice = Math.max(0, ride.notice - dt);
  ride.fete = Math.max(0, ride.fete - dt / FETE_SECONDS);
  const now = lanternsOf(ride);
  if (now.some((lit, i) => lit !== ride.lanterns[i])) {
    ride.lanterns = now;
    ride.notice = NOTICE_SECONDS;
    ride.feteDue = now.every(Boolean);
  }
  if (ride.feteDue && !busy(ride)) celebrate(ride);
}

/** The bike notices trains and robots only this near; the gate opens for a train at this distance. */
const TOUCHES = 12, GATE_FOR_TRAIN = 13, HEARD = 45;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** What stops the bike: everything that stands on the island, and whatever drives by. */
function obstaclesNow({ net, layout, state: { bike }, trains, robots, cars }: RideRef) {
  const moving = [...trains.flatMap((t, i) => (apart(cars[i][1], bike) < TOUCHES ? solidsOf(net, t) : [])), ...robots.flatMap((r) => (apart(robotAt(r), bike) < TOUCHES ? [robotSolid(r)] : []))];
  return moving.length ? { ...layout.obstacles, circles: [...layout.obstacles.circles, ...moving] } : layout.obstacles;
}
/** Trains and robots go about; during a game the trains stand on their sidings. */
function traffic(ride: RideRef, dt: number, away: boolean) {
  const { bike } = ride.state;
  ride.rang = stepTrains(ride.net, ride.trains, bike, dt, away) && ride.cars.some(([engine]) => apart(engine, bike) < HEARD);
  ride.cars = ride.trains.map((t) => carsOf(ride.net, t));
  stepRobots(ride.robots, bike, dt);
}

const HANDS_OFF: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  const raced = racing(ride), keys = ride.flow ? HANDS_OFF : tired(ride.courier, allowed(ride.race, input)), on = busy(ride);
  ride.state = stepRide(ride.net, obstaclesNow(ride), ride.state, keys, dt, on || ride.cars.some((cars) => cars.some((c) => apart(c, MAIN_GATE) < GATE_FOR_TRAIN)));
  if (ride.rivals.length) race(ride, dt);
  const { bike: { x, z, heading, v }, y, air } = ride.state, step = Math.min(dt, BIKE.maxDt);
  ride.sprinting = keys.boost && keys.gas && v > 2;
  const ahead = ride.rivals.filter((r) => r.finished !== null).length;
  ride.race = stepRace(ride.race, { x, y, z, heading, air, sprinting: ride.sprinting, ahead }, dt, ride.best);
  if (raced && ride.race?.phase === "over") ride.settings.finished(ride.settings.get().level, ride.race.place);
  if (!ride.race) ride.rivals = [];
  ride.courier = stepCourier(ride.courier, { x, z, v, air, sprinting: ride.sprinting }, dt, ride.log);
  traffic(ride, step, racing(ride) || delivering(ride.courier));
  ride.life = stepLife(ride.life, x, z, step);
  ride.show = stepShow(ride.show, step);
  tend(ride, step);
  const entered = ride.tracker.update(x, z);
  if (!entered) return;
  worldStore.enterGate(entered);
  // The visit counts, but a card would cover the road.
  if (on) worldStore.closeCard();
}

export function beginRace(ride: RideRef) {
  teleport(ride, START_POSE.x, START_POSE.z, START_POSE.heading);
  ride.courier = null;
  ride.race = startRace();
  park(ride.net, ride.layout, ride.trains);
  ride.rivals = createRivals(ride.settings.get().level, Math.floor(Math.random() * 1e6));
  ride.along = 0;
  worldStore.closeCard();
}
/** Gives a race up, or puts its result away. */
export function endRace(ride: RideRef) {
  ride.race = null;
  ride.rivals = [];
}

/** Parcels for five houses; `again` for the same ones as before. */
export function beginCourier(ride: RideRef, again = false) {
  const round = again && ride.courier ? { stops: ride.courier.stops, limit: ride.courier.limit } : roundOf(ride.net, ride.addresses, Math.floor(Math.random() * 1e6));
  endRace(ride);
  teleport(ride, POST_POSE.x, POST_POSE.z, POST_POSE.heading);
  ride.courier = startCourier(round);
  park(ride.net, ride.layout, ride.trains);
  worldStore.closeCard();
}
/** Gives a delivery up, or puts its result away. */
export const endCourier = (ride: RideRef) => void (ride.courier = null);

const TOWER_HEARS = 20;
/** Near enough to the skills tower to be shown its puzzle. */
export const atTower = (x: number, z: number) => Math.hypot(x - AREAS[1].x, z - AREAS[1].z) < TOWER_HEARS;
/** Opens the puzzle, with the bike turned to the tower that lights up with it. */
export function beginFlow(ride: RideRef) {
  const { x, z } = AREAS[1], tower = ride.layout.reserved[0];
  endRace(ride);
  endCourier(ride);
  teleport(ride, x, z, Math.atan2(tower.x - x, tower.z - z));
  ride.flow = { reached: 1 };
  worldStore.closeCard();
}
export const endFlow = (ride: RideRef) => void (ride.flow = null);
/** The data gets this far now; all the way is kept, and the tower celebrates. */
export function flowed(ride: RideRef, level: FlowLevel, reached: number) {
  ride.flow = { reached };
  if (reached < STATIONS) return;
  ride.flowLog.solved(level);
  ride.show = { ...ride.show, skills: 1 };
}
const LEVELS = 3;
/** How many of the tower's four storeys are lit: by the data while the puzzle is open, else by the levels solved. */
export function storeysLit({ flow, flowLog }: RideRef) {
  const solved = flowLog.get().length;
  return flow ? flow.reached : solved === LEVELS ? STATIONS : solved;
}

/** Starts the show of the machine nearby. */
function wake(ride: RideRef) {
  const { x, z } = ride.state.bike, key = hears(x, z);
  if (!key) return false;
  ride.played.add(key);
  // A show under way is left to finish.
  if (!ride.show[key]) ride.show = { ...ride.show, [key]: 1 };
  return true;
}

/** The bell: robots greet it and the machine nearby puts on its show. It never starts a game. */
export function ring(ride: RideRef): "show" | null {
  hail(ride.robots, ride.state.bike);
  return !busy(ride) && wake(ride) ? "show" : null;
}

/** Starts what is on offer here: the race, a delivery, the puzzle, or the celebration once more. Tells which. */
export function play(ride: RideRef): "race" | "courier" | "flow" | "fete" | null {
  if (busy(ride)) return null;
  const { x, z } = ride.state.bike;
  if (atStart(x, z)) {
    beginRace(ride);
    return "race";
  }
  if (atPost(x, z)) {
    wake(ride);
    beginCourier(ride);
    return "courier";
  }
  if (atTower(x, z)) {
    beginFlow(ride);
    return "flow";
  }
  if (!atLake(x, z) || !ride.lanterns.every(Boolean)) return null;
  celebrate(ride);
  return "fete";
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
