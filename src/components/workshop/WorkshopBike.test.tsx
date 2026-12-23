import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { Group } from "three";
import { afterEach, expect, test, vi } from "vitest";
import { createRideRef } from "./ride-ref";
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
vi.mock("../world/models/bike", () => ({ createBikeModel: () => ({ group: new Group() }), applyBikePose: standIn.pose }));

const figure = vi.hoisted(() => ({ missing: false, helmet: vi.fn(), pose: vi.fn() }));
vi.mock("./character/Character", () => ({
  useCharacter: () => {
    if (figure.missing) throw new Error("404");
    return { group: new Group(), helmet: figure.helmet, pose: figure.pose };
  },
}));

vi.mock("./SoftShadow", () => ({ SoftShadow: () => null }));

import { WorkshopBike } from "./WorkshopBike";

afterEach(() => vi.restoreAllMocks());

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
  standIn.frames.at(-1)!(null, 1 / 60);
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
  expect(container.querySelectorAll("group primitive")).toHaveLength(2);
});

test("StrictMode's double render does not leave a second rider on the bike", () => {
  const model = bikeModel();
  standIn.model = model;
  const { container } = render(<StrictMode><WorkshopBike ride={createRideRef()} tier="high" /></StrictMode>);
  standIn.model = null;
  expect(model.children).toHaveLength(4);
  expect(container.querySelectorAll("primitive")).toHaveLength(2);
});

test("while the model downloads, the stand-in bike is shown and rides", () => {
  standIn.waiting = new Promise(() => {});
  standIn.pose.mockClear();
  const ride = createRideRef();
  const { container } = render(<WorkshopBike ride={ride} tier="high" />);
  standIn.waiting = null;
  expect(container.querySelectorAll("primitive")).toHaveLength(1);
  standIn.frames.at(-1)!(null, 1 / 60);
  expect(standIn.pose).toHaveBeenCalledOnce();
});
