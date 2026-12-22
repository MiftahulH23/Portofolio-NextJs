import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { Group } from "three";
import { afterEach, expect, test, vi } from "vitest";
import { createSlice } from "@/world/workshop/slice";
import { WorldErrorBoundary } from "../hud/WorldErrorBoundary";

const standIn = vi.hoisted(() => ({ frames: [] as ((state: unknown, dt: number) => void)[], pose: vi.fn(), model: null as unknown }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: (state: unknown, dt: number) => void) => void standIn.frames.push(f) }));
vi.mock("./useModel", () => ({
  useModel: () => {
    if (standIn.model) return standIn.model;
    throw new Error("404");
  },
}));
vi.mock("../world/models/bike", () => ({ createBikeModel: () => ({ group: new Group() }), applyBikePose: standIn.pose }));

vi.mock("./SoftShadow", () => ({ SoftShadow: () => null }));

import { WorkshopBike } from "./WorkshopBike";

afterEach(() => vi.restoreAllMocks());

test("a model that fails to load leaves a rideable stand-in", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const worldFailed = vi.fn();
  const slice = createSlice();
  const { container } = render(
    <WorldErrorBoundary onError={worldFailed}>
      <WorkshopBike slice={slice} tier="high" />
    </WorldErrorBoundary>,
  );
  expect(worldFailed).not.toHaveBeenCalled();
  expect(container.querySelector("primitive")).not.toBeNull();
  slice.state = { ...slice.state, y: 3, pitch: -0.1 };
  standIn.frames.at(-1)!(null, 1 / 60);
  expect(standIn.pose.mock.calls[0][1]).toBe(slice.state.bike);
});

test("StrictMode's double render does not leave a second rider on the bike", () => {
  const model = new Group();
  for (const name of ["fork", "wheel_front", "wheel_rear", "crank"]) {
    const node = new Group();
    node.name = name;
    model.add(node);
  }
  standIn.model = model;
  const { container } = render(<StrictMode><WorkshopBike slice={createSlice()} tier="high" /></StrictMode>);
  standIn.model = null;
  expect(model.children).toHaveLength(4);
  expect(container.querySelectorAll("primitive")).toHaveLength(2);
});
