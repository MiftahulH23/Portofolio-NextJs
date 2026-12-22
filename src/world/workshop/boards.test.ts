// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { BOARDS as CITY } from "../billboards";
import { BOARD, placeBoards } from "./boards";
import { createLayout } from "./layout";
import { machineSolids } from "./machines";
import { AREAS, createNet } from "./net";
import { MAIN_GATE } from "./ride";
import { pointAt } from "./road";

const net = createNet(), { boards, solids, things } = createLayout(net, machineSolids(en));

test("eight boards, two faces each, with the same content as before", () => {
  expect(boards.map(({ form, front, back }) => ({ form, front, back }))).toEqual(CITY.map(({ form, front, back }) => ({ form, front, back })));
  expect(new Set(boards.map((b) => b.style))).toEqual(new Set(["painted", "blueprint"]));
});

test("boards stand clear of roads, areas and each other", () => {
  boards.forEach((b, i) => {
    const half = BOARD[b.form].w / 2, at = (d: number) => ({ x: b.x + Math.cos(b.turn) * d, z: b.z - Math.sin(b.turn) * d });
    for (const d of [-half, 0, half]) expect(Math.abs(net.nearest(at(d).x, at(d).z).lateral)).toBeGreaterThan(8);
    for (const a of [...AREAS, MAIN_GATE]) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(25);
    for (const o of boards.slice(0, i)) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThan(40);
  });
  expect(solids.filter((s) => s.owner === "board")).toHaveLength(8);
});

test("the front of each board looks at riders who come up the road on its left", () => {
  for (const b of boards) {
    const hit = net.nearestOn("loop", b.x, b.z);
    expect(hit.lateral).toBeGreaterThan(0);
    expect(-(Math.sin(b.turn) * hit.tan.x + Math.cos(b.turn) * hit.tan.z)).toBeGreaterThan(0.85);
  }
});

test("a board that finds no room says so", () => {
  expect(() => placeBoards(net, () => false)).toThrow(/no room/);
});

test("no tree or building hides a board from riders on the road, from either side", () => {
  const wide: Record<string, number> = { round: 1.7, pine: 1.6, house: 3.5, factory: 6, waterTower: 3, windmill: 2.5 };
  for (const b of boards) {
    const { s } = net.nearestOn("loop", b.x, b.z);
    for (const d of [-30, -20, -12, 12, 20, 30]) {
      const eye = pointAt(net.loop, s + d).pos, dx = b.x - eye.x, dz = b.z - eye.z, l2 = dx * dx + dz * dz;
      for (const t of things) if (wide[t.kind]) {
        const k = Math.min(1, Math.max(0, ((t.x - eye.x) * dx + (t.z - eye.z) * dz) / l2));
        expect(Math.hypot(eye.x + dx * k - t.x, eye.z + dz * k - t.z), `${t.kind} before the board at ${b.x.toFixed()},${b.z.toFixed()}`).toBeGreaterThan(wide[t.kind] * t.scale);
      }
    }
  }
});
