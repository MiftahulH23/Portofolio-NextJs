// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { BIKE } from "../../bike";
import { shoreDistance } from "../island";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { AREAS, createNet } from "../net";
import { begin, createReferee, type Game, type TrailState } from "./game";
import { lanternGame } from "./timing";
import { aimOf, drawingStops, letterGame, PICK_UP, trailGame } from "./trail";

const net = createNet(), layout = createLayout(net, machineSolids(en)), DT = 1 / 60;
const at = (x: number, z: number) => ({ x, z, v: 5, dt: DT, pressed: false });
const row = [{ x: 0, z: 10, r: 1.8 }, { x: 0, z: 20, r: 1.8 }, { x: 0, z: 30, r: 1.8 }];
const game = trailGame("drawing", row, { x: 0, z: 0 }, 60);
const visit = (g: Game<"drawing">, s: TrailState, x: number, z: number) => g.step({ ...s, x, z }, at(x, z));

test("the stops count only in order", () => {
  let s = game.start({ x: 0, z: 0 });
  s = visit(game, s, 0, 20);
  expect(s.done).toBe(0);
  s = visit(game, s, 0, 10);
  expect(s.done).toBe(1);
  s = visit(game, s, 0, 10);
  expect(s.done).toBe(1);
  s = visit(game, visit(game, s, 0, 20), 0, 30);
  expect(s.done).toBe(game.total);
});

test("no stop is skipped at full speed, nor counted from afar", () => {
  let s = game.start({ x: 1.5, z: 0 });
  for (let z = 0; z < 35; z += BIKE.boostMax * BIKE.maxDt) s = game.step(s, at(1.5, z));
  expect(s.done).toBe(3);
  s = game.start({ x: 3, z: 0 });
  for (let z = 0; z < 35; z += 0.5) s = game.step(s, at(3, z));
  expect(s.done).toBe(0);
});

test("the eight dots lie on open, dry ground round the drafting table, far enough apart to steer", () => {
  const dots = drawingStops(layout), g = layout.reserved[AREAS.findIndex((a) => a.key === "education") - 1];
  expect(dots).toHaveLength(8);
  dots.forEach((d, i) => {
    expect(shoreDistance(d.x, d.z)).toBeGreaterThan(4);
    expect(Math.hypot(d.x - g.x, d.z - g.z)).toBeLessThan(g.r);
    for (const c of layout.obstacles.circles) expect(Math.hypot(c.x - d.x, c.z - d.z) - c.r).toBeGreaterThan(1.2);
    const next = dots[(i + 1) % 8];
    expect(Math.hypot(next.x - d.x, next.z - d.z)).toBeGreaterThan(4.5);
  });
});

test("three letter boxes stand by the road near the post tower, within reach of a rider on it", () => {
  const boxes = layout.letterBoxes, g = layout.reserved[AREAS.findIndex((a) => a.key === "contact") - 1];
  expect(boxes).toHaveLength(3);
  boxes.forEach((b, i) => boxes.slice(i + 1).forEach((o) => expect(Math.hypot(b.x - o.x, b.z - o.z)).toBeGreaterThan(22)));
  for (const b of boxes) {
    const away = Math.hypot(b.x - g.x, b.z - g.z);
    expect(away).toBeGreaterThan(20);
    expect(away).toBeLessThan(58);
    expect(Math.abs(net.nearestOn("loop", b.x, b.z).lateral) - PICK_UP).toBeLessThan(4);
  }
});

test("letters are fetched one at a time and brought to the tower", () => {
  const g = letterGame(layout), [a, b, c] = layout.letterBoxes, home = g.home;
  let s = g.start(home);
  const go = (p: { x: number; z: number }) => (s = g.step({ ...s, x: p.x, z: p.z }, at(p.x, p.z)));
  expect(go(home)).toMatchObject({ done: 0, carrying: null });
  expect(go(b)).toMatchObject({ done: 0, carrying: 1 });
  expect(go(a)).toMatchObject({ carrying: 1, taken: [1] });
  expect(go(home)).toMatchObject({ done: 1, carrying: null });
  // An emptied box has no second letter.
  expect(go(b)).toMatchObject({ carrying: null });
  go(a);
  go(home);
  go(c);
  expect(go(home)).toMatchObject({ done: 3, taken: [1, 0, 2] });
  expect(g.total).toBe(3);
});

test("the arrow points at the next dot, the nearest full letter box, or the tower", () => {
  const from = { x: 0, z: 0 }, dots = begin(createReferee(), game, from);
  expect(aimOf(layout, dots, from)).toMatchObject({ x: 0, z: 10 });
  const g = letterGame(layout), [a, b] = layout.letterBoxes, round = begin(createReferee(), g, g.home);
  expect(aimOf(layout, round, a)).toMatchObject({ x: a.x, z: a.z });
  expect(aimOf(layout, round, b)).toMatchObject({ x: b.x, z: b.z });
  const with_ = (over: object) => ({ ...round, play: { ...round.play!, state: { ...round.play!.state, ...over } as never } });
  expect(aimOf(layout, with_({ taken: [0], carrying: 0 }), a)).toMatchObject({ x: g.home.x, z: g.home.z });
  expect(aimOf(layout, with_({ taken: [0] }), a)).not.toMatchObject({ x: a.x, z: a.z });
  expect(aimOf(layout, begin(createReferee(), lanternGame(from, en.skills)), from)).toBeNull();
  expect(aimOf(layout, createReferee(), from)).toBeNull();
});
