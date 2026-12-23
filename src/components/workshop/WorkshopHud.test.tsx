import { worldStore } from "@/world/store";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { AREAS } from "@/world/workshop/net";
import { AREA_LINES } from "@/world/workshop/areas";
import { COURSE, START_LINE, START_POSE } from "@/world/workshop/race/course";
import { COUNTDOWN } from "@/world/workshop/race/race";
import { advance, beginRace, createRideRef, mount, play, ring, teleport } from "./ride-ref";
import { WorkshopHud } from "./WorkshopHud";

const env = vi.hoisted(() => ({ reduce: false }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => env.reduce }));

let frames: FrameRequestCallback[] = [], now = 0;
beforeEach(() => {
  env.reduce = false;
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
const pass = (ride: ReturnType<typeof createRideRef>, i: number) => {
  const g = COURSE[i];
  for (const d of [-1.5, 1.5]) {
    teleport(ride, g.x + g.dx * d, g.z + g.dz * d, 0);
    step(ride, 0.01);
  }
};
const race = () => {
  const ride = show();
  play(ride);
  step(ride, COUNTDOWN + 0.05);
  tick();
  return ride;
};

test("near a machine the bell is suggested, until it has been rung there", () => {
  const ride = show(), hint = () => screen.queryByText("Press Space to ring the bell and see what happens");
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  tick();
  expect(hint()).toBeInTheDocument();
  expect(ring(ride)).toBe("show");
  tick();
  expect(hint()).toBeNull();
});

test("with reduced motion no show is promised, as the machines stay still", () => {
  env.reduce = true;
  const ride = show();
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  tick();
  expect(screen.queryByText(/^Press Space/)).toBeNull();
});

test("at the start line the race is offered, and starting it counts down", () => {
  const ride = show(), offer = () => screen.queryByRole("button", { name: /^Start the race/ });
  expect(offer()).toBeInTheDocument();
  expect(play(ride)).toBe("race");
  tick();
  expect(offer()).toBeNull();
  expect(screen.getByText("3")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Get ready");
  step(ride, 1.2);
  tick();
  expect(screen.getByText("2")).toBeInTheDocument();
  step(ride, COUNTDOWN - 1.2);
  tick();
  expect(screen.getAllByText("Go!")).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent("Go!");
});

test("the panel shows the time, the arches and the strength left, and the clock is not read out", () => {
  const ride = race(), live = screen.getByRole("status");
  expect(screen.getByRole("region", { name: "Dusk Race" })).toBeInTheDocument();
  expect(screen.getByText(`0/${COURSE.length}`)).toBeInTheDocument();
  expect(screen.getByRole("meter", { name: "Strength" })).toHaveAttribute("aria-valuenow", "100");
  const said = live.textContent;
  step(ride, 2);
  tick();
  expect(screen.getByText(/^0:02\.\d$/)).toBeInTheDocument();
  expect(live).toHaveTextContent(said!);
  pass(ride, 0);
  tick();
  expect(live).toHaveTextContent(`Arch 1 of ${COURSE.length}`);
});

test("the difference to the record shows at an arch", () => {
  const ride = show();
  ride.best.save({ seconds: 60, splits: COURSE.map((_, i) => 5 * (i + 1)), trail: [] });
  tick();
  expect(screen.getByText("Record 1:00.0")).toBeInTheDocument();
  play(ride);
  step(ride, COUNTDOWN + 1.05);
  pass(ride, 0);
  tick();
  expect(screen.getByText(/^−(3\.9|4\.0)$/)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(/(3\.9|4\.0) s ahead of your record/);
});

test("the race can be stopped, and started over", async () => {
  const ride = race();
  pass(ride, 0);
  tick();
  await userEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(ride.race).toMatchObject({ phase: "countdown" });
  expect(ride.state).toMatchObject({ air: 0, bike: { x: START_POSE.x, z: START_POSE.z, v: 0 } });
  tick();
  await userEvent.click(screen.getByRole("button", { name: "Stop" }));
  tick();
  expect(ride.race).toBeNull();
  expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  expect(screen.getByRole("button", { name: /^Start the race/ })).toBeInTheDocument();
});

test("the result tells the time, the medal and the record, and can be closed", async () => {
  const ride = race();
  COURSE.forEach((_, i) => pass(ride, i));
  tick();
  expect(screen.getByText("Gold medal")).toBeInTheDocument();
  // The rivals are still on their way.
  expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual([expect.stringMatching(/^1You0:/), "2Bayu", "3Citra", "4Damar"]);
  expect(screen.getByText("A new personal best!")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(/Place 1 of 4.*0:0\d\.\d.*Gold medal/);
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  tick();
  expect(screen.queryByText("Gold medal")).toBeNull();
});

test("riding past an area during the race counts the visit but opens no card", () => {
  worldStore.reset();
  const ride = race(), a = AREA_LINES[1];
  teleport(ride, a.x - a.dx * 4, a.z - a.dz * 4, 0);
  step(ride);
  teleport(ride, a.x, a.z, 0);
  step(ride);
  expect(worldStore.getState()).toMatchObject({ visited: ["skills"], card: null });
});

test("a bell far from everything only rings", () => {
  const ride = show();
  teleport(ride, 0, -30, 0);
  expect(ring(ride)).toBeNull();
  expect(Math.hypot(START_LINE.x, START_LINE.z)).toBeGreaterThan(100);
});

test("the level is chosen at the start line, with its own record, and kept", async () => {
  const ride = show();
  expect(screen.getByRole("radio", { name: /Easy/ })).toBeChecked();
  ride.best.save({ seconds: 70, splits: COURSE.map((_, i) => 6 * (i + 1)), trail: [] });
  tick();
  expect(screen.getByText("Record 1:10.0")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: /Hard/ }));
  tick();
  expect(screen.getByRole("radio", { name: /Hard/ })).toBeChecked();
  expect(screen.queryByText("Record 1:10.0")).toBeNull();
  expect(createRideRef().settings.get().level).toBe("hard");
  await userEvent.click(screen.getByRole("button", { name: /^Start the race/ }));
  expect(ride.rivals).toHaveLength(3);
  expect(ride.race).toMatchObject({ phase: "countdown" });
});

test("the ghost can be switched off once there is a record", async () => {
  const ride = show();
  expect(screen.queryByRole("checkbox")).toBeNull();
  ride.best.save({ seconds: 70, splits: COURSE.map((_, i) => 6 * (i + 1)), trail: [] });
  tick();
  await userEvent.click(screen.getByRole("checkbox", { name: "Ride against my record" }));
  tick();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(ride.settings.get().ghost).toBe(false);
});

test("the place shows while racing and is remembered at the end", () => {
  const ride = race(), place = () => screen.getByTestId("place").textContent;
  ride.rivals = ride.rivals.map((r) => ({ ...r, along: 200 }));
  step(ride, 0.05);
  tick();
  expect(place()).toBe("4/4");
  ride.rivals = ride.rivals.map((r, i) => (i < 2 ? { ...r, finished: 50 + i } : { ...r, along: 0 }));
  COURSE.forEach((_, i) => pass(ride, i));
  tick();
  expect(screen.getByText("Bronze medal")).toBeInTheDocument();
  expect(ride.settings.get().places).toEqual({ easy: 3 });
  expect(screen.getAllByRole("listitem").map((l) => l.textContent!.slice(1, 6))).toEqual(["Bayu0", "Citra", "You0:", "Damar"]);
});

test("the rivals leave when the race is stopped", async () => {
  const ride = race();
  await userEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(ride.rivals).toEqual([]);
});

test("a button gets the rider off and on again, and the speed goes meanwhile", async () => {
  const ride = show();
  expect(screen.getByText("km/h")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Get off" }));
  tick();
  expect(ride.walk).not.toBeNull();
  expect(screen.queryByText("km/h")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Get on" }));
  tick();
  expect(ride.walk).toBeNull();
  expect(screen.getByText("km/h")).toBeInTheDocument();
});

test("during a race there is no getting off", () => {
  const ride = show();
  act(() => beginRace(ride));
  tick();
  expect(screen.queryByRole("button", { name: "Get off" })).toBeNull();
});

test("on foot the nearest area is the walker's, and Space is for waving", () => {
  const ride = show();
  teleport(ride, AREAS[4].x + 20, AREAS[4].z, 0);
  mount(ride);
  ride.walk = { ...ride.walk!, x: AREAS[4].x + 9, z: AREAS[4].z };
  tick();
  expect(screen.getByText("Education · 9 m")).toBeInTheDocument();
  expect(screen.getByText("Press Space to wave and see what happens")).toBeInTheDocument();
});
