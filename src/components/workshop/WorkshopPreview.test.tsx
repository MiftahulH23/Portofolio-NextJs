import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderWithLanguage } from "@/test/render";

const env = vi.hoisted(() => ({ webgl: true, broken: false }));
vi.mock("@/hooks/useWebGLSupport", () => ({ useWebGLSupport: () => env.webgl }));
vi.mock("@/components/world/audio", () => ({ getAudio: () => ({ unlock() {}, bell() {} }) }));
vi.mock("./WorkshopCanvas", () => ({
  default: function FakeCanvas() {
    if (env.broken) throw new Error("no graphics");
    return <p>fake-canvas</p>;
  },
}));

import { WorkshopPreview } from "./WorkshopPreview";

beforeEach(() => {
  Object.assign(env, { webgl: true, broken: false });
  window.matchMedia ??= vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => vi.restoreAllMocks());

test("mounts the canvas only after Start", async () => {
  renderWithLanguage(<WorkshopPreview />);
  expect(screen.getByRole("heading", { name: "Workshop preview" })).toBeVisible();
  expect(screen.queryByText("fake-canvas")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  expect(await screen.findByText("fake-canvas")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Start riding" })).not.toBeInTheDocument();
});

test("without WebGL shows the message and no Start button", () => {
  env.webgl = false;
  renderWithLanguage(<WorkshopPreview />);
  expect(screen.getByText("This device can't show the 3D preview.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Start riding" })).not.toBeInTheDocument();
});

test("a failed canvas offers Try again, which remounts it", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  env.broken = true;
  renderWithLanguage(<WorkshopPreview />);
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  expect(await screen.findByText("The preview couldn't load.")).toBeVisible();
  env.broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("fake-canvas")).toBeInTheDocument();
  expect(screen.queryByText("The preview couldn't load.")).not.toBeInTheDocument();
});
