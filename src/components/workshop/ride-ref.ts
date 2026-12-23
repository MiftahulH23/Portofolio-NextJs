import type { Object3D } from "three";
import { en } from "@/content/en";
import { BIKE, type BikeInput } from "@/world/bike";
import { asleep, createAreaTracker, hears, type Life, stepLife, stepShow, workshopStore } from "@/world/workshop/areas";
import { advanceGame, begin, createReferee, type Game, type Referee, stop } from "@/world/workshop/games/game";
import { createRecords, type Records } from "@/world/workshop/games/records";
import { assemblyGame, lanternGame, sortingGame } from "@/world/workshop/games/timing";
import { drawingStops, groundOf, letterGame, REACH, trailGame } from "@/world/workshop/games/trail";
import { rideHeight } from "@/world/workshop/island";
import { machineSolids } from "@/world/workshop/machines";
import { createLayout, type Layout } from "@/world/workshop/layout";
import type { AreaKey, RoadNet } from "@/world/workshop/net";
import { createRide, type RideState, stepRide } from "@/world/workshop/ride";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface RideRef { net: RoadNet; layout: Layout; state: RideState; life: Life; show: Life; games: Games; referee: Referee; records: Records; /** The bell rang since the last step of the game. */ pressed: boolean; tracker: ReturnType<typeof createAreaTracker> }

type Games = Partial<Record<AreaKey, Game>>;
/** The game at each machine. */
function createGames(layout: Layout): Games {
  const at = (area: AreaKey) => groundOf(layout, area);
  return {
    skills: lanternGame(at("skills"), en.skills), experience: assemblyGame(at("experience"), en.experience), projects: sortingGame(at("projects")),
    education: trailGame("drawing", drawingStops(layout), at("education"), REACH), contact: letterGame(layout),
  } as Games;
}

export function createRideRef(): RideRef {
  const { net, state } = createRide(), layout = createLayout(net, machineSolids(en));
  return {
    net, state, layout, life: asleep(), show: asleep(), games: createGames(layout), referee: createReferee(), records: createRecords(() => window.localStorage), pressed: false,
    tracker: createAreaTracker(),
  };
}

export function advance(ride: RideRef, input: BikeInput, dt: number) {
  ride.state = stepRide(ride.net, ride.layout.obstacles, ride.state, input, dt);
  const { x, z } = ride.state.bike;
  const step = Math.min(dt, BIKE.maxDt);
  ride.life = stepLife(ride.life, x, z, step);
  ride.show = stepShow(ride.show, step);
  const was = ride.referee, playing = was.play?.game;
  ride.referee = advanceGame(was, { x, z, v: ride.state.bike.v, pressed: ride.pressed, dt }, ride.records);
  ride.pressed = false;
  const won = playing && ride.referee.result && (Object.keys(ride.games) as AreaKey[]).find((k) => ride.games[k] === playing);
  if (won) ride.show = { ...ride.show, [won]: 1 };
  const entered = ride.tracker.update(x, z);
  if (!entered) return;
  workshopStore.enterGate(entered);
  // The visit counts, but the card would cover the game.
  if (ride.referee.play) workshopStore.closeCard();
}

/** The bell: a try in the game under way, or the start of the one nearby. Tells what it did. */
export function ring(ride: RideRef): "try" | "start" | null {
  if (ride.referee.play) {
    ride.pressed = true;
    return "try";
  }
  const { x, z } = ride.state.bike, area = hears(x, z), game = area && ride.games[area];
  if (!game) return null;
  ride.referee = begin(ride.referee, game, { x, z });
  workshopStore.closeCard();
  return "start";
}

export const stopGame = (ride: RideRef) => void (ride.referee = stop(ride.referee));

export function teleport(ride: RideRef, x: number, z: number, heading: number) {
  ride.state = { ...ride.state, y: rideHeight(ride.net, x, z), bike: { ...ride.state.bike, x, z, heading, v: 0, steer: 0, lean: 0 } };
}

/** Heading first, then the slope, then the lean, so the bike always tips around its own axes. */
export function stand(group: Object3D, { state }: RideRef) {
  group.rotation.order = "YXZ";
  group.position.set(state.bike.x, state.y, state.bike.z);
  group.rotation.set(state.pitch, state.bike.heading, state.bike.lean);
}
