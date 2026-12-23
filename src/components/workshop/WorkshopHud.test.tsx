import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { AREAS } from "@/world/workshop/net";
import { AREA_LINES, workshopStore } from "@/world/workshop/areas";
import { advance, createRideRef, ring, teleport } from "./ride-ref";
import { WorkshopHud } from "./WorkshopHud";

let frames: FrameRequestCallback[] = [], now = 0;
beforeEach(() => {
  frames = [];
  localStorage.clear();
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null) as never;
});
const tick = () => act(() => {
  now += 500;
  frames.splice(0).forEach((f) => f(now));
});
function show() {
  const ride = createRideRef();
  render(<LanguageProvider><WorkshopHud ride={ride} /></LanguageProvider>);
  tick();
  return ride;
}

test("names the nearest area with its distance, and the speed", () => {
  const ride = show();
  expect(screen.getByText(/^Profile · \d+ m$/)).toBeInTheDocument();
  teleport(ride, AREAS[4].x + 20, AREAS[4].z, 0);
  ride.state = { ...ride.state, bike: { ...ride.state.bike, v: 10 } };
  tick();
  expect(screen.getByText("Education · 20 m")).toBeInTheDocument();
  expect(screen.getByText("16")).toBeInTheDocument();
});

test("the area is announced once per change, not every metre", () => {
  const ride = show(), live = screen.getByRole("status");
  expect(live).toHaveTextContent("Nearest area: Profile");
  const changes = vi.fn();
  const watch = new MutationObserver(changes);
  watch.observe(live, { subtree: true, characterData: true, childList: true });
  for (const d of [1, 2, 3]) {
    teleport(ride, AREAS[0].x, AREAS[0].z - d, 0);
    tick();
  }
  expect(watch.takeRecords()).toHaveLength(0);
  teleport(ride, AREAS[5].x, AREAS[5].z, 0);
  tick();
  expect(live).toHaveTextContent("Nearest area: Contact");
});

const step = (ride: ReturnType<typeof createRideRef>, seconds = 0.1) => {
  for (let t = 0; t < seconds; t += 1 / 60) advance(ride, { gas: false, brake: false, left: false, right: false, boost: false }, 1 / 60);
};

test("near a machine its game is offered; playing shows the goal, the progress and a way to stop", async () => {
  const ride = show(), offer = () => screen.queryByText("Press Space to play: Light the lanterns");
  expect(offer()).toBeNull();
  teleport(ride, AREAS[1].x + 10, AREAS[1].z, 0);
  tick();
  expect(offer()).toBeInTheDocument();
  expect(ring(ride)).toBe("start");
  step(ride);
  tick();
  expect(offer()).toBeNull();
  expect(screen.getByText("Press Space when the light reaches the gold frame")).toBeInTheDocument();
  expect(screen.getByText("0/4")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Light the lanterns: 0 of 4");
  await userEvent.click(screen.getByRole("button", { name: "Stop" }));
  tick();
  expect(ride.referee.play).toBeNull();
  expect(offer()).toBeInTheDocument();
});

test("the clock runs without being announced every second", () => {
  const ride = show();
  teleport(ride, AREAS[1].x + 10, AREAS[1].z, 0);
  ring(ride);
  step(ride, 2.1);
  tick();
  expect(screen.getByText("0:02")).toBeInTheDocument();
  const said = screen.getByRole("status").textContent;
  step(ride, 2);
  tick();
  expect(screen.getByText("0:04")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(said!);
});

test("a finished game shows the time and the record, starts the show, and then makes way", () => {
  const ride = show();
  teleport(ride, AREAS[1].x + 10, AREAS[1].z, 0);
  ring(ride);
  const { play } = ride.referee;
  ride.referee = { play: { ...play!, seconds: 21.4, state: { ...play!.state, done: 3, at: 0, wait: 0 } as never }, result: null };
  ring(ride);
  step(ride, 0.02);
  tick();
  expect(screen.getByText("Your time 0:21.4")).toBeInTheDocument();
  expect(screen.getByText("A new personal best!")).toBeInTheDocument();
  expect(ride.show.skills).toBeGreaterThan(0.9);
  step(ride, 7);
  tick();
  expect(screen.queryByText(/^Your time/)).toBeNull();
  expect(screen.getByText("Press Space to play: Light the lanterns")).toBeInTheDocument();
});

test("riding past an area while playing counts the visit but opens no card", () => {
  workshopStore.reset();
  const ride = show(), a = AREA_LINES[1];
  teleport(ride, a.x - a.dx * 3, a.z - a.dz * 3, 0);
  step(ride);
  ring(ride);
  teleport(ride, a.x, a.z, 0);
  step(ride);
  expect(workshopStore.getState()).toMatchObject({ visited: ["skills"], card: null });
});

test("the letter round says what to do next", () => {
  const ride = show();
  teleport(ride, AREAS[5].x, AREAS[5].z, 0);
  ring(ride);
  step(ride);
  tick();
  expect(screen.getByText("Follow the arrow to a letter box and fetch a letter")).toBeInTheDocument();
  teleport(ride, ride.layout.letterBoxes[0].x, ride.layout.letterBoxes[0].z, 0);
  step(ride);
  tick();
  expect(screen.getByText("Take the letter to the post tower")).toBeInTheDocument();
});
