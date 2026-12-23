// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "../layout";
import { assemblyLine, lanternTower, machineSolids } from "../machines";
import { createNet } from "../net";
import { begin, createReferee, type Game } from "./game";
import { assemblyGame, lanternGame, sortingGame } from "./timing";
import { drawingStops, groundOf, REACH, trailGame } from "./trail";
import { playView } from "./view";

const layout = createLayout(createNet(), machineSolids(en)), content = { rings: lanternTower(en.skills).rings, line: assemblyLine(en.experience), projects: en.projects };
const games = [lanternGame(groundOf(layout, "skills"), en.skills), assemblyGame(groundOf(layout, "experience"), en.experience), sortingGame(groundOf(layout, "projects"))] as unknown as Game[];
const viewOf = (game: Game, done: number, upright: boolean) => {
  const ref = begin(createReferee(), game);
  return playView(layout, content, { ...ref, play: { ...ref.play!, state: { ...ref.play!.state, done } } }, upright)!;
};

test("the view of a machine stands in the open, close by, for every step of its game", () => {
  for (const game of games) for (let done = 0; done < game.total; done++) for (const upright of [true, false]) {
    const { eye, look } = viewOf(game, done, upright), away = Math.hypot(eye.x - look.x, eye.z - look.z);
    expect(away).toBeGreaterThan(6);
    expect(away).toBeLessThan(18);
    for (const c of layout.tall) expect(Math.hypot(c.x - eye.x, c.z - eye.z) - c.r, `${game.key} ${done}`).toBeGreaterThan(0.8);
  }
});

test("the view climbs with the tower's storeys and follows the stations", () => {
  expect(viewOf(games[0], 3, false).look.y - viewOf(games[0], 0, false).look.y).toBeGreaterThan(8);
  const a = viewOf(games[1], 0, true).look, b = viewOf(games[1], 2, true).look;
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(10);
});

test("games about riding keep the usual view", () => {
  const home = groundOf(layout, "education");
  expect(playView(layout, content, begin(createReferee(), trailGame("drawing", drawingStops(layout), home, REACH) as unknown as Game), false)).toBeNull();
  expect(playView(layout, content, createReferee(), false)).toBeNull();
});
