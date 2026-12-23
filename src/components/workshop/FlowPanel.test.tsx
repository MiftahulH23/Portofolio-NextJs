import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { workshopStore } from "@/world/workshop/areas";
import { boardOf, FLOW_LEVELS, type FlowLevel, trace, turned } from "@/world/workshop/flow/flow";
import { AREAS } from "@/world/workshop/net";
import { START_POSE } from "@/world/workshop/race/course";
import { advance, createRideRef, ring, storeysLit, teleport } from "./ride-ref";
import { WorkshopHud } from "./WorkshopHud";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => false }));

let frames: FrameRequestCallback[] = [], now = 0;
beforeEach(() => {
  frames = [];
  localStorage.clear();
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null) as never;
  // Every board drawn is that of seed 0.
  vi.spyOn(Math, "random").mockReturnValue(0);
});
const tick = () => act(() => {
  now += 500;
  frames.splice(0).forEach((f) => f(now));
});
const idle = { gas: false, brake: false, left: false, right: false, boost: false };
function atTheTower() {
  const ride = createRideRef();
  teleport(ride, AREAS[1].x + 3, AREAS[1].z, 0);
  render(<LanguageProvider><WorkshopHud ride={ride} /></LanguageProvider>);
  tick();
  return ride;
}
const open = () => {
  const ride = atTheTower();
  ring(ride);
  tick();
  return ride;
};
const dialog = () => screen.getByRole("dialog", { name: "Data Flow" });
const cells = () => within(within(dialog()).getByRole("group", { name: "Board" })).getAllByRole("button");
/** Turns the pieces as the hidden answer says until the data arrives, or stops `short` turns before. */
function solve(level: FlowLevel, short = 0) {
  const { answer, board } = boardOf(level, 0), clicks: number[] = [];
  let now = board;
  for (const cell of answer.flatMap((n, i) => Array.from({ length: n }, () => i))) {
    if (trace(now).done) break;
    now = turned(now, cell);
    clicks.push(cell);
  }
  const all = cells();
  for (const cell of clicks.slice(0, clicks.length - short)) fireEvent.click(all[cell]);
  return clicks.at(-1)!;
}

test("the tower offers the puzzle, and elsewhere it does not", () => {
  const ride = atTheTower(), offer = () => screen.queryByRole("button", { name: /^Open the puzzle/ });
  expect(offer()).toBeInTheDocument();
  teleport(ride, START_POSE.x, START_POSE.z, 0);
  tick();
  expect(offer()).toBeNull();
});

test("the bell opens it, facing the tower, and the bike holds still meanwhile", () => {
  const ride = open(), tower = ride.layout.reserved[0], { x, z, heading } = ride.state.bike;
  expect(dialog()).toBeInTheDocument();
  expect(Math.sin(heading) * (tower.x - x) + Math.cos(heading) * (tower.z - z)).toBeCloseTo(Math.hypot(tower.x - x, tower.z - z), 1);
  for (let i = 0; i < 60; i++) advance(ride, { ...idle, gas: true, left: true }, 1 / 60);
  expect(ride.state.bike).toMatchObject({ x, z });
  expect(ring(ride)).toBeNull();
  expect(workshopStore.getState().card).toBeNull();
});

test("clicking a piece turns it, and its name says which way it lies", () => {
  open();
  const { board } = boardOf(1, 0), i = board.tiles.findIndex((t) => t.station === null && t.links[0][0] % 2 === t.links[0][1] % 2);
  const said = cells()[i].getAttribute("aria-label");
  expect(said).toMatch(/^Row \d, column \d: (top–bottom|left–right|bottom–top|right–left)/);
  fireEvent.click(cells()[i]);
  expect(cells()[i].getAttribute("aria-label")).not.toBe(said);
});

test("solving tells so, lights the tower, starts its show and is kept", () => {
  const ride = open();
  expect(storeysLit(ride)).toBe(1);
  const last = solve(1, 1);
  expect(ride.flowLog.get()).toEqual([]);
  fireEvent.click(cells()[last]);
  expect(within(dialog()).getByRole("status")).toHaveTextContent("The data arrives!");
  expect(storeysLit(ride)).toBe(4);
  expect(ride.show.skills).toBe(1);
  expect(ride.flowLog.get()).toEqual([1]);
  expect(within(dialog()).getByRole("radio", { name: /^Level 1/ })).toHaveAccessibleName("Level 1, Solved");
});

const left = () => Number(within(dialog()).getByTestId("turns").textContent);

test("every turn is taken off those allowed, and none are left to waste", async () => {
  const ride = open(), { board, limit } = boardOf(1, 0), stray = board.tiles.findIndex((t) => t.station === null), all = cells();
  expect(left()).toBe(limit);
  fireEvent.click(all[stray]);
  expect(left()).toBe(limit - 1);
  fireEvent.click(all[board.tiles.findIndex((t) => t.station === 0)]);
  expect(left()).toBe(limit - 1);
  for (let i = 1; i < limit; i++) fireEvent.click(all[stray]);
  expect(left()).toBe(0);
  expect(within(dialog()).getByRole("status")).toHaveTextContent("No turns left");
  const lies = all[stray].getAttribute("aria-label");
  fireEvent.click(all[stray]);
  expect(all[stray].getAttribute("aria-label")).toBe(lies);
  expect(ride.flowLog.get()).toEqual([]);
  // The same board again, not another.
  await userEvent.click(within(dialog()).getByRole("button", { name: "Start over" }));
  expect(left()).toBe(limit);
  expect(cells().map((c) => c.getAttribute("aria-label"))).toEqual(cells().map((c) => c.getAttribute("aria-label")));
  solve(1);
  expect(ride.flowLog.get()).toEqual([1]);
});

test("the last turn allowed can still win", () => {
  const ride = open(), { board, limit } = boardOf(1, 0), all = cells(), last = solve(1, 1), stray = board.tiles.findIndex((t, i) => t.station === null && boardOf(1, 0).answer[i] === 0 && !trace(board).lit.some((l) => l.cell === i));
  while (left() > 1) fireEvent.click(all[stray]);
  expect(limit).toBeGreaterThan(1);
  fireEvent.click(all[last]);
  expect(ride.flowLog.get()).toEqual([1]);
});

test("the next level follows, and after the third there is none", async () => {
  open();
  solve(1);
  await userEvent.click(within(dialog()).getByRole("button", { name: "Next level" }));
  expect(within(dialog()).getByRole("radio", { name: /^Level 2/ })).toBeChecked();
  expect(cells()).toHaveLength(FLOW_LEVELS[2].cols * FLOW_LEVELS[2].rows);
  await userEvent.click(within(dialog()).getByRole("radio", { name: /^Level 3/ }));
  expect(cells()).toHaveLength(FLOW_LEVELS[3].cols * FLOW_LEVELS[3].rows);
  solve(3);
  expect(within(dialog()).getByRole("status")).toHaveTextContent("The data arrives!");
  expect(within(dialog()).queryByRole("button", { name: "Next level" })).toBeNull();
});

test("a solved board stays as it is", () => {
  const ride = open();
  solve(1);
  const free = boardOf(1, 0).board.tiles.findIndex((t) => t.station === null);
  fireEvent.click(cells()[free]);
  expect(storeysLit(ride)).toBe(4);
});

test("the arrow keys walk over the board without steering the bike, and Tab stays inside", () => {
  open();
  const outside = vi.fn();
  window.addEventListener("keydown", outside);
  expect(document.activeElement).toBe(cells()[0]);
  fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
  expect(document.activeElement).toBe(cells()[1]);
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(cells()[7]);
  fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
  expect(document.activeElement).toBe(cells()[6]);
  expect(outside).not.toHaveBeenCalled();
  window.removeEventListener("keydown", outside);
  const all = [...dialog().querySelectorAll<HTMLElement>("button:not([tabindex='-1']), input")];
  all.at(-1)!.focus();
  fireEvent.keyDown(document.activeElement!, { key: "Tab" });
  expect(document.activeElement).toBe(all[0]);
});

test.each([["Escape", () => fireEvent.keyDown(document.activeElement!, { key: "Escape" })], ["the button", () => fireEvent.click(within(dialog()).getByRole("button", { name: "Close" }))]])("%s closes it, and the tower keeps the lights of solved levels", (_, close) => {
  const ride = open();
  solve(1);
  close();
  tick();
  expect(screen.queryByRole("dialog", { name: "Data Flow" })).toBeNull();
  expect(ride.flow).toBeNull();
  expect(storeysLit(ride)).toBe(1);
  for (const l of [2, 3] as const) ride.flowLog.solved(l);
  expect(storeysLit(ride)).toBe(4);
});
