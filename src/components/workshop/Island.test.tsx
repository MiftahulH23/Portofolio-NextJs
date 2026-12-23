import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderWithLanguage } from "@/test/render";

const env = vi.hoisted(() => ({ webgl: true, broken: false, offline: false, reload: vi.fn() }));
vi.mock("./reload", () => ({ reloadPage: env.reload }));
vi.mock("@/hooks/useWebGLSupport", () => ({ useWebGLSupport: () => env.webgl }));
vi.mock("@/components/world/audio", () => ({ getAudio: () => ({ unlock() {}, bell() {} }) }));
function FakeCanvas({ onReady, onLost, onFail }: { onReady(): void; onLost(): void; onFail(): void }) {
  if (env.broken) throw new Error("no graphics");
  return <><button onClick={onReady}>fake-canvas</button><button onClick={onLost}>lose</button><button onClick={onFail}>refuse</button></>;
}
vi.mock("./WorkshopCanvas", () => ({
  get default() {
    if (env.offline) throw new Error("chunk failed");
    return FakeCanvas;
  },
}));

import { Island } from "./Island";

beforeEach(() => {
  Object.assign(env, { webgl: true, broken: false, offline: false });
  window.matchMedia ??= vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => vi.restoreAllMocks());

test("mounts the canvas only after Start, and shows it with the first picture", async () => {
  renderWithLanguage(<Island />);
  expect(screen.queryByText("fake-canvas")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  const canvas = await screen.findByText("fake-canvas");
  expect(screen.getByRole("button", { name: "Loading the island…" })).toBeDisabled();
  await userEvent.click(canvas);
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
});

test("without WebGL shows the message and no Start button", () => {
  env.webgl = false;
  renderWithLanguage(<Island />);
  expect(screen.getByText("This device does not support 3D graphics. The compact version contains the same information.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Start riding" })).not.toBeInTheDocument();
});

test("a failed canvas offers Try again, which remounts it", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  env.broken = true;
  renderWithLanguage(<Island />);
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  expect(await screen.findByText("The island couldn't load.")).toBeVisible();
  env.broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("fake-canvas")).toBeInTheDocument();
  expect(screen.queryByText("The island couldn't load.")).not.toBeInTheDocument();
});

test("after a failed download, Try again reloads the page", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  env.offline = true;
  renderWithLanguage(<Island />);
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(env.reload).toHaveBeenCalledOnce();
});

test("a refused 3D context offers Try again", async () => {
  renderWithLanguage(<Island />);
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  await userEvent.click(await screen.findByText("refuse"));
  expect(screen.getByText("The island couldn't load.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});

test("while the lost-graphics message is up, nothing behind it can be reached", async () => {
  renderWithLanguage(<Island />);
  await userEvent.click(screen.getByRole("button", { name: "Start riding" }));
  await userEvent.click(await screen.findByText("fake-canvas"));
  expect(screen.getByText("fake-canvas").closest("[inert]")).toBeNull();
  await userEvent.click(screen.getByText("lose"));
  expect(screen.getByRole("alertdialog", { name: "3D mode stopped" })).toBeVisible();
  expect(screen.getByText("fake-canvas").closest("[inert]")).not.toBeNull();
});
