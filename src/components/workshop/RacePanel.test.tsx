import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { renderWithLanguage } from "@/test/render";
import { Controls } from "./RacePanel";

test("after a click on Restart the keys belong to the bike again; with the keyboard the place is kept", async () => {
  const onRestart = vi.fn();
  renderWithLanguage(<Controls onStop={() => {}} onRestart={onRestart} />);
  const restart = screen.getByRole("button", { name: "Restart" });
  await userEvent.click(restart);
  expect(restart).not.toHaveFocus();
  await userEvent.keyboard(" ");
  expect(onRestart).toHaveBeenCalledOnce();
  restart.focus();
  await userEvent.keyboard("{Enter}");
  expect(onRestart).toHaveBeenCalledTimes(2);
  expect(restart).toHaveFocus();
});
