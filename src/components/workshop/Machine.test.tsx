import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { Machine } from "./Machine";
import { createRideRef } from "./ride-ref";

type Frame = (s: { camera: { position: { x: number; z: number } } }) => void;
const env = vi.hoisted(() => ({ frames: [] as Frame[] }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: Frame) => void env.frames.push(f) }));
beforeEach(() => {
  env.frames = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const ride = createRideRef(), ground = ride.layout.reserved[0];
const look = (away: number) => act(() => env.frames.at(-1)!({ camera: { position: { x: ground.x + away, z: ground.z } } }));

function Broken(): never {
  throw new Error("no model");
}

test("a machine's model is only asked for once the rider comes near", () => {
  render(<Machine ride={ride} area="skills" standIn={<i>outline</i>}><b>model</b></Machine>);
  look(200);
  expect(screen.queryByText("model")).toBeNull();
  expect(screen.getByText("outline")).toBeInTheDocument();
  look(115);
  expect(screen.getByText("model")).toBeInTheDocument();
});

test("a model that fails to load leaves a recognisable stand-in", () => {
  render(<Machine ride={ride} area="skills" standIn={<i>outline</i>}><Broken /></Machine>);
  look(30);
  // One is shown from afar, the other in the model's place.
  expect(screen.getAllByText("outline")).toHaveLength(2);
});
