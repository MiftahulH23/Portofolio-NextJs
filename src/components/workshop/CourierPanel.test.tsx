import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { POST_POSE } from "@/world/workshop/courier/addresses";
import { workshopStore } from "@/world/workshop/areas";
import { START_POSE } from "@/world/workshop/race/course";
import { advance, beginCourier, createRideRef, type RideRef, ring, teleport } from "./ride-ref";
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
const idle = { gas: false, brake: false, left: false, right: false, boost: false };
const step = (ride: RideRef, seconds = 0.01, keys = idle) => {
  for (let t = 0; t < seconds; t += 1 / 60) advance(ride, keys, 1 / 60);
};
function atThePost() {
  const ride = createRideRef();
  teleport(ride, POST_POSE.x + 3, POST_POSE.z, 0);
  render(<LanguageProvider><WorkshopHud ride={ride} /></LanguageProvider>);
  tick();
  return ride;
}
const deliver = (ride: RideRef, n = 5) => {
  for (const s of ride.courier!.stops.slice(0, n)) {
    teleport(ride, s.x, s.z, 0);
    step(ride);
  }
};
const under = () => {
  const ride = atThePost();
  ring(ride);
  step(ride, 1, { ...idle, gas: true });
  tick();
  return ride;
};
const button = (name: RegExp | string) => screen.getByRole("button", { name });

test("the post tower offers a delivery, and says what there is to reach", () => {
  atThePost();
  expect(button(/^Start delivering/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Post Run" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["All five in time", "15 seconds to spare"]);
});

test("elsewhere there is no offer", () => {
  const ride = atThePost();
  teleport(ride, START_POSE.x, START_POSE.z, 0);
  tick();
  expect(screen.queryByRole("button", { name: /^Start delivering/ })).toBeNull();
});

test("the bell hands out the parcels, sets off the letters, and puts the rider at the post", () => {
  const ride = atThePost();
  expect(ring(ride)).toBe("courier");
  expect(ride.show.contact).toBe(1);
  expect(ride.state.bike).toMatchObject({ x: POST_POSE.x, z: POST_POSE.z, v: 0 });
  step(ride, 2);
  tick();
  const panel = screen.getByRole("region", { name: "Post Run" });
  expect(panel).toHaveTextContent("The clock starts when you do");
  expect(panel).toHaveTextContent("0/5");
  expect(ride.courier).toMatchObject({ phase: "plan", left: ride.courier!.limit });
  expect(ring(ride)).toBeNull();
});

test("shows the time and the parcels handed over", () => {
  const ride = under();
  expect(ride.courier!.phase).toBe("running");
  deliver(ride, 2);
  tick();
  const panel = screen.getByRole("region", { name: "Post Run" });
  expect(panel).toHaveTextContent("2/5");
  expect(panel).not.toHaveTextContent("The clock starts when you do");
  expect(screen.getByTestId("left")).toHaveTextContent(/^\d:\d\d$/);
  expect(screen.getByRole("status")).toHaveTextContent("Parcel 2 of 5 delivered");
  ride.courier = { ...ride.courier!, left: 7.26 };
  tick();
  expect(screen.getByTestId("left")).toHaveTextContent("0:07.2");
});

test("a finished round tells the time left and both goals", () => {
  const ride = under();
  deliver(ride);
  tick();
  const result = screen.getByRole("region", { name: "Post Run" });
  expect(result).toHaveTextContent("All delivered!");
  expect(within(result).getAllByRole("img", { name: "Reached" })).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent(/All delivered! \d+\.\d s left/);
  expect(ride.log.get().spare).toBe(true);
});

test("running out of time shows how far it got, and the same round can be tried again", async () => {
  const ride = under(), { stops } = ride.courier!;
  deliver(ride, 3);
  ride.courier = { ...ride.courier!, left: 0.001 };
  teleport(ride, 0, 0, 0);
  step(ride);
  tick();
  const result = screen.getByRole("region", { name: "Post Run" });
  expect(result).toHaveTextContent("Out of time");
  expect(result).toHaveTextContent("3 of 5 delivered");
  await userEvent.click(button("Restart"));
  expect(ride.courier).toMatchObject({ phase: "plan", stops, done: [false, false, false, false, false] });
});

test("other addresses can be drawn, and the result put away", async () => {
  const ride = under(), { stops } = ride.courier!;
  deliver(ride);
  tick();
  await userEvent.click(button("New addresses"));
  expect(ride.courier!.stops).not.toEqual(stops);
  step(ride, 1, { ...idle, gas: true });
  deliver(ride);
  tick();
  await userEvent.click(button("Close"));
  expect(ride.courier).toBeNull();
});

test("a delivery can be stopped", async () => {
  const ride = under();
  await userEvent.click(button("Stop"));
  tick();
  expect(ride.courier).toBeNull();
  expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
});

test("no card opens on the way, though the area counts as visited", () => {
  const ride = atThePost();
  beginCourier(ride);
  step(ride, 0.1, { ...idle, gas: true });
  expect(workshopStore.getState().card).toBeNull();
  expect(workshopStore.getState().visited).toContain("contact");
});

test("the best delivery is on the offer at the next visit", () => {
  const ride = under();
  deliver(ride);
  ride.courier = null;
  teleport(ride, POST_POSE.x, POST_POSE.z, 0);
  tick();
  expect(screen.getByText(/^Best: \d+\.\d s left$/)).toBeInTheDocument();
  expect(screen.getAllByRole("img", { name: "Reached" })).toHaveLength(2);
});

test("sprinting tires the rider on a delivery as well", () => {
  const ride = under();
  step(ride, 6, { ...idle, gas: true, boost: true });
  expect(ride.courier!.spent).toBe(true);
  expect(ride.sprinting).toBe(false);
});
