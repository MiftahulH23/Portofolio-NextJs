import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { FETE_SECONDS, NOTICE_SECONDS } from "@/world/workshop/lanterns";
import { advance, beginFlow, createRideRef, endFlow, play, type RideRef, teleport } from "./ride-ref";
import { WorkshopHud } from "./WorkshopHud";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => false }));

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
const step = (ride: RideRef, seconds = 0.02) => {
  for (let t = 0; t < seconds; t += 1 / 60) advance(ride, { gas: false, brake: false, left: false, right: false, boost: false }, 1 / 60);
};
/** `earlier` is what was achieved on an earlier visit. */
function onTheBridge(earlier?: (ride: RideRef) => void) {
  earlier?.(createRideRef());
  const ride = createRideRef();
  teleport(ride, 0, -41, 0);
  render(<LanguageProvider><WorkshopHud ride={ride} /></LanguageProvider>);
  step(ride);
  tick();
  return ride;
}
const five = (ride: RideRef) => {
  for (const level of ["easy", "medium", "hard"] as const) ride.settings.finished(level, 1);
  ride.log.won(20);
  for (const l of [1, 2] as const) ride.flowLog.solved(l);
};
const six = (ride: RideRef) => {
  five(ride);
  ride.flowLog.solved(3);
};
const panel = () => screen.getByRole("region", { name: "Six Lanterns" });

test("on the bridge the list tells how each lantern is lit, and which are", () => {
  onTheBridge((ride) => ride.settings.finished("easy", 1));
  const rows = within(panel()).getAllByRole("listitem");
  expect(rows).toHaveLength(6);
  expect(rows[0]).toHaveTextContent("Dusk Race: win on Easy");
  expect(within(rows[0]).getByRole("img", { name: "Lit" })).toBeInTheDocument();
  expect(within(panel()).getAllByRole("img", { name: "Lit" })).toHaveLength(1);
  expect(panel()).toHaveTextContent("1/6");
});

test("a new lantern is announced for a while, one from an earlier visit is not", () => {
  const ride = onTheBridge((r) => r.settings.finished("easy", 1)), notice = () => screen.queryByText("A lantern lights up on the lake: 2 of 6", { ignore: "[role=status]" });
  expect(screen.queryByText(/^A lantern lights up/)).toBeNull();
  teleport(ride, 100, -90, 0);
  ride.settings.finished("medium", 1);
  step(ride);
  tick();
  expect(notice()).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("A lantern lights up on the lake: 2 of 6");
  step(ride, NOTICE_SECONDS + 0.1);
  tick();
  expect(notice()).toBeNull();
});

test("the sixth sets off the celebration, once the puzzle is closed", () => {
  const ride = onTheBridge(five);
  beginFlow(ride);
  ride.flowLog.solved(3);
  step(ride, 1);
  expect(ride.fete).toBe(0);
  // The news waits as well, however long the puzzle stays open.
  step(ride, NOTICE_SECONDS + 1);
  expect(ride.notice).toBeGreaterThan(0);
  endFlow(ride);
  step(ride);
  expect(ride.fete).toBeGreaterThan(0.9);
  expect(ride.show).toMatchObject({ skills: expect.closeTo(1, 1), experience: expect.closeTo(1, 1), contact: expect.closeTo(1, 1) });
  tick();
  expect(screen.getByText("All six lanterns are lit!", { ignore: "[role=status]" })).toBeInTheDocument();
  step(ride, FETE_SECONDS + 0.1);
  expect(ride.fete).toBe(0);
});

test("on a later visit nothing goes off by itself, but Enter on the bridge plays it again", () => {
  const ride = onTheBridge(six);
  step(ride, 1);
  expect(ride.fete).toBe(0);
  expect(panel()).toHaveTextContent("Light up the sky");
  // Nothing left to explain, so the list makes room for the view.
  expect(within(panel()).queryByRole("list")).toBeNull();
  expect(play(ride)).toBe("fete");
  expect(ride.fete).toBe(1);
  tick();
  expect(screen.queryByRole("region", { name: "Six Lanterns" })).toBeNull();
});

test("with lanterns still dark there is nothing to play on the bridge", () => {
  const ride = onTheBridge(five);
  expect(play(ride)).toBeNull();
  expect(ride.fete).toBe(0);
});
