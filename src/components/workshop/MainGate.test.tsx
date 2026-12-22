import { render } from "@testing-library/react";
import { Group } from "three";
import { afterEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { createSlice } from "@/world/workshop/slice";

const env = vi.hoisted(() => ({ frames: [] as (() => void)[], reduce: false, broken: false, model: null as unknown }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: () => void) => void env.frames.push(f) }));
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
const show = (slice = createSlice()) => render(<LanguageProvider><MainGate slice={slice} /></LanguageProvider>);
afterEach(() => {
  vi.restoreAllMocks();
  env.reduce = env.broken = false;
});

test("both doors swing away from an approaching rider", () => {
  const model = (env.model = gate()), slice = createSlice();
  show(slice);
  slice.state = { ...slice.state, gateOpen: 1 };
  env.frames.at(-1)!();
  // The free edge of each door, one unit in from its hinge, must end up beyond the gate (+Z).
  const edgeZ = (name: string, inward: number) => -Math.sin(model.getObjectByName(name)!.rotation.y) * inward;
  expect(edgeZ("door_left", 1)).toBeGreaterThan(0.9);
  expect(edgeZ("door_right", -1)).toBeGreaterThan(0.9);
});

test("with reduced motion the doors already stand open", () => {
  env.reduce = true;
  const model = (env.model = gate());
  show();
  env.frames.at(-1)!();
  expect(Math.abs(model.getObjectByName("door_left")!.rotation.y)).toBeCloseTo(1.75);
  expect(model.getObjectByName("gear_1")!.rotation.z).toBeCloseTo(0);
});

test("without the model, simple posts and a beam stand in", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  env.broken = true;
  expect(show().container.querySelectorAll("boxgeometry").length).toBe(3);
});
