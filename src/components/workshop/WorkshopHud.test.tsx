import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { AREAS } from "@/world/workshop/net";
import { createRideRef, teleport } from "./ride-ref";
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
