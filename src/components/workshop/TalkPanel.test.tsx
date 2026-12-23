import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { talks } from "@/content/talks";
import { renderWithLanguage } from "@/test/render";
import { worldStore } from "@/world/store";
import type { Talk } from "@/world/workshop/talks";
import { TalkOffer, TalkPanel } from "./TalkPanel";

beforeEach(() => worldStore.reset());
const show = (talk: Talk) => {
  const did = { onNext: vi.fn(), onClose: vi.fn() };
  renderWithLanguage(<TalkPanel talk={talk} {...did} />);
  return did;
};

test("the bubble tells who speaks, one sentence, and how many there are", async () => {
  const did = show({ who: "tea", line: 0 });
  const bubble = screen.getByRole("dialog", { name: talks.en.tea.who });
  expect(bubble).toHaveAttribute("aria-modal", "false");
  expect(screen.getByRole("status")).toHaveTextContent(talks.en.tea.lines[0]);
  expect(bubble).not.toHaveTextContent(talks.en.tea.lines[1]);
  expect(bubble).toHaveTextContent("1/3");
  expect(screen.queryByRole("link")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(did.onNext).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "Close conversation" }));
  expect(did.onClose).toHaveBeenCalledOnce();
});

test("with the last sentence comes the project it is about", () => {
  show({ who: "tea", line: 2 });
  expect(screen.getByRole("link", { name: "See the project" })).toHaveAttribute("href", "/projects/esteh-scm");
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
});

test("the bank employee opens the card about work, which waits to be read", async () => {
  const did = show({ who: "banker", line: 1 });
  await userEvent.click(screen.getByRole("button", { name: "See the experience" }));
  expect(did.onClose).toHaveBeenCalledOnce();
  expect(worldStore.getState()).toMatchObject({ card: "experience", asked: true });
});

test("the man at the guard post opens the card with the ways to get in touch, and says so", async () => {
  show({ who: "guard", line: 1 });
  await userEvent.click(screen.getByRole("button", { name: "See the contact details" }));
  expect(worldStore.getState()).toMatchObject({ card: "contact", asked: true });
});

test("the offer names whom to talk to", async () => {
  const start = vi.fn();
  renderWithLanguage(<TalkOffer who="imam" onStart={start} />);
  await userEvent.click(screen.getByRole("button", { name: `Talk to: ${talks.en.imam.who}` }));
  expect(start).toHaveBeenCalledOnce();
});
