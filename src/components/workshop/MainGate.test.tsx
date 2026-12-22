import { render } from "@testing-library/react";
import { Group } from "three";
import { afterEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { createRideRef } from "./ride-ref";

const env = vi.hoisted(() => ({ frames: [] as ((s: { camera: { position: { x: number; z: number } } }) => void)[], reduce: false, broken: false, model: null as unknown }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: (typeof env.frames)[number]) => void env.frames.push(f) }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => env.reduce }));
vi.mock("../world/fonts", () => ({ useFontsReady: () => false, canvasFonts: () => ({ display: "x", mono: "x" }) }));
vi.mock("./useModel", () => ({
  useModel: () => {
    if (env.broken) throw new Error("404");
    return env.model;
  },
}));

import { MainGate } from "./MainGate";

function gate() {
  const g = new Group();
  for (const name of ["door_left", "door_right", "gear_1", "gear_2", "gear_3", "gear_4"]) {
    const n = new Group();
    n.name = name;
    g.add(n);
  }
  return g;
}
const show = (ride = createRideRef()) => render(<LanguageProvider><MainGate ride={ride} /></LanguageProvider>);
afterEach(() => {
  vi.restoreAllMocks();
  env.reduce = env.broken = false;
  env.frames = [];
});

test("both doors swing away from an approaching rider", () => {
  const model = (env.model = gate()), ride = createRideRef();
  show(ride);
  ride.state = { ...ride.state, gateOpen: 1 };
  env.frames.forEach((f) => f({ camera: { position: { x: 112, z: -60 } } }));
  // The free edge of each door, one unit in from its hinge, must end up beyond the gate (+Z).
  const edgeZ = (name: string, inward: number) => -Math.sin(model.getObjectByName(name)!.rotation.y) * inward;
  expect(edgeZ("door_left", 1)).toBeGreaterThan(0.9);
  expect(edgeZ("door_right", -1)).toBeGreaterThan(0.9);
});

test("with reduced motion the doors already stand open", () => {
  env.reduce = true;
  const model = (env.model = gate());
  show();
  env.frames.forEach((f) => f({ camera: { position: { x: 112, z: -60 } } }));
  expect(Math.abs(model.getObjectByName("door_left")!.rotation.y)).toBeCloseTo(1.75);
  expect(model.getObjectByName("gear_1")!.rotation.z).toBeCloseTo(0);
});

test("without the model, simple posts, a beam and working doors stand in", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  env.broken = true;
  expect(show().container.querySelectorAll("boxgeometry").length).toBe(5);
});
