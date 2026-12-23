import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { Group } from "three";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRideRef, mount, teleport } from "./ride-ref";
import { WorldErrorBoundary } from "../hud/WorldErrorBoundary";

const standIn = vi.hoisted(() => ({ frames: [] as ((state: unknown, dt: number) => void)[], pose: vi.fn(), model: null as unknown, waiting: null as Promise<void> | null }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: (state: unknown, dt: number) => void) => void standIn.frames.push(f) }));
vi.mock("./useModel", () => ({
  useModel: () => {
    if (standIn.waiting) throw standIn.waiting;
    if (standIn.model) return standIn.model;
    throw new Error("404");
  },
}));
vi.mock("../world/models/bike", () => ({ createBikeModel: () => ({ group: new Group(), rider: new Group() }), applyBikePose: standIn.pose }));

const figure = vi.hoisted(() => ({ missing: false, group: null as Group | null, helmet: vi.fn(), pose: vi.fn() }));
vi.mock("./character/Character", () => ({
  useCharacter: () => {
    if (figure.missing) throw new Error("404");
    return { group: figure.group ?? new Group(), helmet: figure.helmet, pose: figure.pose };
  },
}));

vi.mock("./SoftShadow", () => ({ SoftShadow: () => null, FootShadow: () => null }));

import { WorkshopBike } from "./WorkshopBike";

beforeEach(() => void (standIn.frames.length = 0));
afterEach(() => vi.restoreAllMocks());
const frame = () => standIn.frames.forEach((f) => f({ clock: { elapsedTime: 0 } }, 1 / 60));

test("a model that fails to load leaves a rideable stand-in", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const worldFailed = vi.fn();
  const ride = createRideRef();
  const { container } = render(
    <WorldErrorBoundary onError={worldFailed}>
      <WorkshopBike ride={ride} tier="high" />
    </WorldErrorBoundary>,
  );
  expect(worldFailed).not.toHaveBeenCalled();
  expect(container.querySelector("primitive")).not.toBeNull();
  ride.state = { ...ride.state, y: 3, pitch: -0.1 };
  frame();
  expect(standIn.pose.mock.calls[0][1]).toBe(ride.state.bike);
});

function bikeModel() {
  const model = new Group();
  for (const name of ["fork", "wheel_front", "wheel_rear", "crank"]) {
    const node = new Group();
    node.name = name;
    model.add(node);
  }
  return model;
}

test("the main character rides with a helmet on", () => {
  standIn.model = bikeModel();
  render(<WorkshopBike ride={createRideRef()} tier="high" />);
  standIn.model = null;
  expect(figure.helmet).toHaveBeenLastCalledWith(true);
});

test("a character that fails to load leaves the plain rider on the detailed bike", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  figure.missing = true;
  standIn.model = bikeModel();
  const { container } = render(<WorkshopBike ride={createRideRef()} tier="high" />);
  standIn.model = null;
  figure.missing = false;
  // The bike and its stand, the plain rider, and a figure for walking.
  expect(container.querySelectorAll("primitive")).toHaveLength(4);
});

test("StrictMode's double render does not leave a second rider on the bike", () => {
  const model = bikeModel();
  standIn.model = model;
  const { container } = render(<StrictMode><WorkshopBike ride={createRideRef()} tier="high" /></StrictMode>);
  standIn.model = null;
  expect(model.children).toHaveLength(4);
  // The bike, its stand and one character.
  expect(container.querySelectorAll("primitive")).toHaveLength(3);
});

test("while the model downloads, the stand-in bike is shown and rides", () => {
  standIn.waiting = new Promise(() => {});
  standIn.pose.mockClear();
  const ride = createRideRef();
  const { container } = render(<WorkshopBike ride={ride} tier="high" />);
  standIn.waiting = null;
  // The bike with its rider, and a figure for walking.
  expect(container.querySelectorAll("primitive")).toHaveLength(2);
  frame();
  expect(standIn.pose).toHaveBeenCalledOnce();
});

test("off the bike the character stands where the walker is, without the helmet, and gets back on", () => {
  standIn.model = bikeModel();
  figure.group = new Group();
  const ride = createRideRef(), run = (s: number) => {
    for (let t = 0; t < s; t += 1 / 30) standIn.frames.at(-1)!({ clock: { elapsedTime: t } }, 1 / 30);
  };
  teleport(ride, 119, -14, 1);
  render(<WorkshopBike ride={ride} tier="high" />);
  standIn.model = null;
  run(0.1);
  mount(ride);
  run(0.6);
  expect(figure.group.position.x).toBeCloseTo(ride.walk!.x);
  expect(figure.group.position.z).toBeCloseTo(ride.walk!.z);
  expect(figure.helmet).toHaveBeenLastCalledWith(false);
  mount(ride);
  run(0.6);
  expect(figure.group.position.x).toBeCloseTo(ride.state.bike.x);
  expect(figure.helmet).toHaveBeenLastCalledWith(true);
});
