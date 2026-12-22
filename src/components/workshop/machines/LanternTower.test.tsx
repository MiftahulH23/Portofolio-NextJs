import { act, render } from "@testing-library/react";
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from "three";
import { afterEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { createRideRef } from "../ride-ref";

type Frame = (s: { camera: { position: { x: number; z: number } } }, dt: number) => void;
const env = vi.hoisted(() => ({ frames: [] as unknown[], reduce: false, model: null as unknown }));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: unknown) => void env.frames.push(f) }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => env.reduce }));
vi.mock("../../world/fonts", () => ({ useFontsReady: () => false, canvasFonts: () => ({ display: "x", mono: "x" }) }));
vi.mock("../useModel", () => ({ useModel: () => env.model }));

import { LanternTower } from "./LanternTower";

afterEach(() => {
  vi.restoreAllMocks();
  env.reduce = false;
  env.frames = [];
});

/** How far the first name plate moves in a second beside a tower that is awake. */
function travel(life: number) {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const model = new Group();
  for (const name of ["foot", "storey", "bracket", "ring", "plate", "head", "lamp"]) {
    const node = new Group();
    node.name = name;
    node.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
    model.add(node);
  }
  env.model = model;
  const put = vi.spyOn(InstancedMesh.prototype, "setMatrixAt"), ride = createRideRef(), { x, z } = ride.layout.reserved[0];
  ride.life = { ...ride.life, skills: life };
  render(<LanguageProvider><LanternTower ride={ride} /></LanguageProvider>);
  const step = () => act(() => env.frames.forEach((f) => (f as Frame)({ camera: { position: { x: x + 20, z } } }, 0.1)));
  step();
  // The plates are placed last, all of them each time.
  const first = () => new Matrix4().copy(put.mock.calls.at(-1)![1]).elements.slice(12, 15);
  const before = first();
  env.frames = env.frames.slice(-3);
  for (let i = 0; i < 10; i++) step();
  const after = first();
  return Math.hypot(...before.map((v, i) => v - after[i]));
}

test("the name rings turn slowly while the tower is awake", () => {
  const far = travel(1);
  expect(far).toBeGreaterThan(0.1);
  expect(far).toBeLessThan(2);
});

test("the name rings stand still while asleep, and for people who ask for less motion", () => {
  expect(travel(0)).toBe(0);
  env.frames = [];
  env.reduce = true;
  expect(travel(1)).toBe(0);
});
