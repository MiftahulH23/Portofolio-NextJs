import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithLanguage } from "@/test/render";
import { worldStore } from "@/world/store";
import { IslandMenu } from "./IslandMenu";

beforeEach(() => {
  if (worldStore.getState().muted) worldStore.toggleMute();
});
const more = () => screen.getByRole("button", { name: "More options" });

test("sound, language and the compact version are within reach", async () => {
  renderWithLanguage(<IslandMenu />);
  await userEvent.click(screen.getByRole("button", { name: "Mute sound" }));
  expect(worldStore.getState().muted).toBe(true);
  expect(screen.getByRole("button", { name: "Turn sound on" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Compact version" })).toHaveAttribute("href", "/ringkas");
  await userEvent.click(screen.getByRole("button", { name: "Switch language to Indonesian" }));
  expect(screen.getByRole("link", { name: "Versi ringkas" })).toBeInTheDocument();
});

test("on a phone they unfold from one button, and fold away again", async () => {
  renderWithLanguage(<IslandMenu />);
  expect(screen.queryByRole("switch")).toBeNull();
  await userEvent.click(more());
  expect(more()).toHaveAttribute("aria-expanded", "true");
  await userEvent.click(screen.getByRole("switch", { name: "Sound" }));
  expect(screen.getByRole("switch", { name: "Sound" })).not.toBeChecked();
  await userEvent.click(document.body);
  expect(more()).toHaveAttribute("aria-expanded", "false");
});

test("Escape folds the menu away, gives the focus back, and does not reach the game", async () => {
  const game = vi.fn();
  window.addEventListener("keydown", game);
  renderWithLanguage(<IslandMenu />);
  more().focus();
  fireEvent.click(more());
  fireEvent.keyDown(screen.getByRole("switch", { name: "Sound" }), { key: "Escape", code: "Escape" });
  expect(more()).toHaveAttribute("aria-expanded", "false");
  expect(more()).toHaveFocus();
  expect(game).not.toHaveBeenCalled();
  window.removeEventListener("keydown", game);
});

test("after a mouse click the keys belong to the bike again, after a key press they stay", () => {
  renderWithLanguage(<IslandMenu />);
  const mute = screen.getByRole("button", { name: "Mute sound" });
  mute.focus();
  fireEvent.click(mute, { detail: 0 });
  expect(mute).toHaveFocus();
  fireEvent.click(mute, { detail: 1 });
  expect(mute).not.toHaveFocus();
});
