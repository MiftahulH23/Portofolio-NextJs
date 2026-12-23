import { worldStore } from "@/world/store";
import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput, type BikeState } from "@/world/bike";
import type { Circle } from "@/world/geometry";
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
import { createRide, gateSolids, MAIN_GATE, type Obstacles, type RideState, stepGate, stepRide } from "@/world/workshop/ride";
import { bikeSpotNear, spotBeside, stepWalk, type Walker } from "@/world/workshop/walk";
import { createRobots, hail, type Robot, robotAt, robotSolid, stepRobots } from "@/world/workshop/traffic/robots";
import { talks } from "@/content/talks";
import { type Talk, type TalkerId, talkerNear, within } from "@/world/workshop/talks";
import { createVillagers, greetVillagers, stepVillagers, type Villager, villagerSolids } from "@/world/workshop/villagers";
import { type Car, carsOf, createTraffic, fewer, type Kind, park, solidsOf, stepTrains, type Train } from "@/world/workshop/traffic/trains";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef {
  net: RoadNet; layout: Layout; state: RideState;
  /** The visitor on foot, or null in the saddle; the bike then stands where `state` has it. */
  walk: Walker | null;
  /** Braking to get off. */
  wantsOff: boolean;
  /** Keys held since before getting off or on, which count again once let go. */
  stale: Set<keyof BikeInput>;
  /** What was held down in the last frame. */
  held: readonly (keyof BikeInput)[];
  /** What is left of a wave of the hand, 1 to 0. */
  wave: number;
  life: Life; show: Life;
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
  trains: Train[]; robots: Robot[]; villagers: Villager[];
  /** Who can be talked to from here, the conversation under way, and who has been talked to. */
  talker: TalkerId | null; talk: Talk | null; met: Set<TalkerId>;
  /** Less motion is wanted: the villagers stay where they are. */
  calm: boolean;
  /** Where the cars of each of them are right now. */
  cars: Car[][];
  /** What rang or honked just now, near enough to be heard. */
  rang: Kind | null;
  /** Sprinting right now. */
  sprinting: boolean;
  tracker: ReturnType<typeof createAreaTracker>;
}

const shelf = () => window.localStorage;

const lanternsOf = ({ settings, log, flowLog }: Pick<RideRef, "settings" | "log" | "flowLog">) => lanternsLit({ places: settings.get().places, post: log.get(), solved: flowLog.get() });

export function createRideRef(): RideRef {
  const { net, state } = createRide(), settings = createSettings(shelf), layout = createLayout(net, machineSolids(en)), log = createLog(shelf), flowLog = createFlowLog(shelf), trains = createTraffic(net);
  return {
    net, state, layout, walk: null, wantsOff: false, stale: new Set(), held: [], wave: 0, courier: null, log, flow: null, flowLog, lanterns: lanternsOf({ settings, log, flowLog }), trains, robots: createRobots(net, layout), villagers: createVillagers(net, layout), talker: null, talk: null, met: new Set(), calm: false, cars: trains.map((t) => carsOf(net, t)), rang: null, notice: 0, fete: 0, feteDue: false, addresses: addressesOf(net, layout), life: asleep(), show: asleep(), played: new Set(),
    race: null, best: createBest(shelf, settings.get().level), settings, rivals: [], along: 0, sprinting: false, tracker: createAreaTracker(),
  };
}

/** Where the visitor is, riding or on foot. */
export function visitor({ walk, state: { bike, y } }: RideRef): { x: number; y: number; z: number; heading: number; v: number } {
  return walk ?? { x: bike.x, y, z: bike.z, heading: bike.heading, v: bike.v };
}

const racing = ({ race }: RideRef) => race !== null && race.phase !== "over";
/** The ramps stand on the road from the countdown until the result is put away, as long as the rivals are about. */
export const rampsOut = ({ race }: Pick<RideRef, "race">) => race !== null;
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

const WAVE_SECONDS = 1.2;
/** The bike notices trains and robots only this near; the gate opens for a train at this distance. */
const TOUCHES = 12, GATE_FOR_TRAIN = 13, HEARD = 45;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** What stops the bike: everything that stands on the island, and whatever drives by. */
function obstaclesNow(ride: RideRef) {
  const { net, layout, trains, robots, cars } = ride, at = visitor(ride);
  const moving = [...trains.flatMap((t, i) => (cars[i].some((c) => apart(c, at) < TOUCHES) ? solidsOf(net, t) : [])), ...robots.flatMap((r) => (apart(robotAt(r), at) < TOUCHES ? [robotSolid(r)] : [])), ...villagerSolids(ride.villagers, at, TOUCHES)];
  return moving.length ? { ...layout.obstacles, circles: [...layout.obstacles.circles, ...moving] } : layout.obstacles;
}
/** For the light version. */
export function lighten(ride: RideRef) {
  ride.trains = fewer(ride.trains);
  ride.cars = ride.trains.map((t) => carsOf(ride.net, t));
}
/** Trains, scooters, cars and robots go about; during a game all but the robots stand on the verge. */
function traffic(ride: RideRef, dt: number, away: boolean) {
  const at = visitor(ride);
  const who = stepTrains(ride.net, ride.trains, ride.walk ? [at, ride.state.bike] : at, dt, away);
  ride.rang = who && apart(ride.cars[ride.trains.indexOf(who)][0], at) < HEARD ? who.kind : null;
  ride.cars = ride.trains.map((t) => carsOf(ride.net, t));
  stepRobots(ride.robots, at, dt);
  for (const v of ride.villagers) v.talking = v.look === ride.talk?.who;
  stepVillagers(ride.villagers, at, ride.walk ? [ride.state.bike] : [], dt, ride.calm);
}

const HANDS_OFF: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };

const KEYS = Object.keys(HANDS_OFF) as (keyof BikeInput)[];
/** What is held down, without the keys still held from before getting off or on. */
function fresh(ride: RideRef, input: BikeInput): BikeInput {
  const { stale } = ride;
  ride.held = KEYS.filter((k) => input[k]);
  for (const k of stale) if (!input[k]) stale.delete(k);
  if (!stale.size) return input;
  return Object.fromEntries(KEYS.map((k) => [k, input[k] && !stale.has(k)])) as unknown as BikeInput;
}

const PARKED = { from: [-0.6, 0, 0.6], r: 0.25, lean: -0.13, slow: 1 };
/** What a parked bike takes up. */
const parked = ({ x, z, heading }: BikeState): Circle[] => PARKED.from.map((d) => ({ x: x + Math.sin(heading) * d, z: z + Math.cos(heading) * d, r: PARKED.r }));
/** Everything in a walker's way but the bike. */
function aroundWalker(ride: RideRef): Obstacles {
  const { rects, circles } = obstaclesNow(ride);
  return { rects, circles: [...circles, ...gateSolids(ride.state.gateOpen)] };
}

function getOff(ride: RideRef) {
  const { bike, y } = ride.state, spot = spotBeside(ride.net, aroundWalker(ride), bike);
  ride.wantsOff = false;
  if (!spot) return false;
  ride.walk = { ...spot, y, heading: bike.heading, v: 0, phase: 0 };
  ride.state = { ...ride.state, bike: { ...bike, v: 0, steer: 0 } };
  ride.stale = new Set(ride.held);
  return true;
}
const REACH = 3;
/** Back in the saddle; a bike further off than a few steps comes to the walker. */
function getOn(ride: RideRef, w: Walker) {
  if (apart(w, ride.state.bike) > REACH) {
    const spot = bikeSpotNear(ride.net, aroundWalker(ride), w);
    if (!spot) return false;
    teleport(ride, spot.x, spot.z, spot.heading);
  }
  ride.walk = null;
  ride.stale = new Set(ride.held);
  return true;
}

export const canMount = (ride: RideRef) => !busy(ride);
/** Gets off the bike, braking first at speed, or back on it. Tells which, or null when it can't be done here. */
export function mount(ride: RideRef): "off" | "on" | "braking" | null {
  if (busy(ride)) return null;
  if (ride.walk) return getOn(ride, ride.walk) ? "on" : null;
  if (ride.state.air || Math.abs(ride.state.bike.v) > PARKED.slow) {
    ride.wantsOff = true;
    ride.stale = new Set(ride.held);
    return "braking";
  }
  return getOff(ride) ? "off" : null;
}
/** Steps on foot, while the bike leans on its stand. */
function stroll(ride: RideRef, w: Walker, input: BikeInput, dt: number, hold: boolean) {
  const { bike } = ride.state, { rects, circles } = aroundWalker(ride);
  ride.walk = stepWalk(ride.net, { rects, circles: [...circles, ...parked(bike)] }, w, input, dt);
  ride.state = { ...ride.state, ...stepGate(ride.state, ride.walk, ride.walk.v, hold, dt), bike: { ...bike, v: 0, lean: bike.lean + (PARKED.lean - bike.lean) * Math.min(1, dt * 8) } };
}
/** Brakes for getting off, unless the rider pedals on. */
function slowing(ride: RideRef, input: BikeInput): BikeInput {
  if (input.gas) ride.wantsOff = false;
  if (!ride.wantsOff) return input;
  const { v } = ride.state.bike;
  return { ...HANDS_OFF, brake: v > 0, gas: v < -PARKED.slow, left: input.left, right: input.right };
}

export function advance(ride: RideRef, held: BikeInput, dt: number) {
  const input = slowing(ride, fresh(ride, held));
  const raced = racing(ride), keys = ride.flow ? HANDS_OFF : tired(ride.courier, allowed(ride.race, input)), on = busy(ride);
  const hold = on || ride.cars.some((cars) => cars.some((c) => apart(c, MAIN_GATE) < GATE_FOR_TRAIN));
  if (ride.walk) stroll(ride, ride.walk, input, Math.min(dt, BIKE.maxDt), hold);
  else {
    ride.state = stepRide(ride.net, obstaclesNow(ride), ride.state, keys, dt, hold, rampsOut(ride));
    if (ride.wantsOff && !ride.state.air && Math.abs(ride.state.bike.v) <= PARKED.slow) getOff(ride);
  }
  if (ride.rivals.length) race(ride, dt);
  const { x, y, z, heading, v } = visitor(ride), { air } = ride.state, step = Math.min(dt, BIKE.maxDt);
  ride.sprinting = keys.boost && keys.gas && v > 2;
  const ahead = ride.rivals.filter((r) => r.finished !== null).length;
  ride.race = stepRace(ride.race, { x, y, z, heading, air, sprinting: ride.sprinting, ahead }, dt, ride.best);
  if (raced && ride.race?.phase === "over") ride.settings.finished(ride.settings.get().level, ride.race.place);
  if (!ride.race) ride.rivals = [];
  ride.courier = stepCourier(ride.courier, { x, z, v, air, sprinting: ride.sprinting }, dt, ride.log);
  attend(ride);
  traffic(ride, step, rampsOut(ride) || delivering(ride.courier));
  ride.wave = Math.max(0, ride.wave - step / WAVE_SECONDS);
  ride.life = stepLife(ride.life, x, z, step);
  ride.show = stepShow(ride.show, step);
  tend(ride, step);
  const entered = ride.tracker.update(x, z);
  if (!entered) return;
  worldStore.enterGate(entered);
  endTalk(ride);
  // The visit counts, but a card would cover the road.
  if (on) worldStore.closeCard();
}

/** Notices who can be talked to from here, and ends a talk that was walked away from. */
function attend(ride: RideRef) {
  const at = visitor(ride), { talk } = ride;
  if (talk && (busy(ride) || apart(ride.villagers.find((v) => v.look === talk.who)!, at) > within.leave)) endTalk(ride);
  ride.talker = busy(ride) ? null : ride.talk?.who ?? talkerNear(ride.villagers, at, ride.walk ? 0 : at.v, ride.talker);
}
/** Starts a talk with whoever is near, or goes on to the next sentence; after the last one it is over. */
export function talkOn(ride: RideRef): boolean {
  const { talk, talker } = ride;
  if (busy(ride) || !(talk || talker)) return false;
  if (talk) ride.talk = talk.line + 1 < talks.en[talk.who].lines.length ? { ...talk, line: talk.line + 1 } : null;
  else if (talker) {
    ride.talk = { who: talker, line: 0 };
    ride.met.add(talker);
    worldStore.closeCard();
  }
  return true;
}
export const endTalk = (ride: RideRef) => void (ride.talk = null);

export function beginRace(ride: RideRef) {
  endTalk(ride);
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
  endTalk(ride);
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
  endTalk(ride);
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
  const { x, z } = visitor(ride), key = hears(x, z);
  if (!key) return false;
  ride.played.add(key);
  // A show under way is left to finish.
  if (!ride.show[key]) ride.show = { ...ride.show, [key]: 1 };
  return true;
}

/** The bell, or on foot a wave: robots greet it and the machine nearby puts on its show. It never starts a game. */
export function ring(ride: RideRef): "show" | null {
  if (ride.walk) ride.wave = 1;
  hail(ride.robots, visitor(ride));
  greetVillagers(ride.villagers, visitor(ride));
  return !busy(ride) && wake(ride) ? "show" : null;
}

/** Starts what is on offer here: a talk, the race, a delivery, the puzzle, or the celebration once more. Tells which. */
export function play(ride: RideRef): "talk" | "race" | "courier" | "flow" | "fete" | null {
  if (busy(ride)) return null;
  if (talkOn(ride)) return "talk";
  const { x, z } = visitor(ride);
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

/** Puts the visitor somewhere, on the bike. */
export function teleport(ride: RideRef, x: number, z: number, heading: number) {
  ride.walk = null;
  ride.wantsOff = false;
  ride.wave = 0;
  ride.state = { ...ride.state, y: rideHeight(ride.net, x, z), air: 0, rise: 0, bike: { ...ride.state.bike, x, z, heading, v: 0, steer: 0, lean: 0 } };
}

/** Heading first, then the slope, then the lean, so the bike always tips around its own axes. */
export function stand(group: Object3D, { state }: RideRef) {
  group.rotation.order = "YXZ";
  group.position.set(state.bike.x, state.y, state.bike.z);
  group.rotation.set(state.pitch, state.bike.heading, state.bike.lean);
}
