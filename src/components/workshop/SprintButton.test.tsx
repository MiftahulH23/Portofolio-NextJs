import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { renderWithLanguage } from "@/test/render";
import { bikeInput } from "@/world/input";
import { worldStore } from "@/world/store";
import { SprintButton } from "./SprintButton";

afterEach(() => act(() => worldStore.reset()));

test("a card that opens under the finger ends the sprint", () => {
  renderWithLanguage(<SprintButton />);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Sprint" }), { pointerId: 1 });
  expect(bikeInput).toMatchObject({ boost: true, gas: true });
  act(() => worldStore.enterGate("skills"));
  expect(bikeInput).toMatchObject({ boost: false, gas: false });
});

test("a card that opens while only the ride button is held changes nothing", () => {
  renderWithLanguage(<SprintButton />);
  bikeInput.gas = true;
  act(() => worldStore.enterGate("skills"));
  expect(bikeInput.gas).toBe(true);
  bikeInput.gas = false;
});
