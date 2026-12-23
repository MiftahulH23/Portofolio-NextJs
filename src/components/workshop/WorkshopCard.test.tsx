import { worldStore } from "@/world/store";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { useLanguage } from "@/context/LanguageContext";
import { en } from "@/content/en";
import { id } from "@/content/id";
import { renderWithLanguage } from "@/test/render";
import { WorkshopCard } from "./WorkshopCard";

beforeEach(() => worldStore.reset());

function LangButton() {
  return <button onClick={useLanguage().toggleLanguage}>lang</button>;
}
const show = () => renderWithLanguage(<><LangButton /><WorkshopCard /></>);

test("the card shows the same content as the summary, in both languages", async () => {
  show();
  expect(screen.queryByRole("dialog")).toBeNull();
  for (const c of [en, id]) {
    act(() => worldStore.openCard("skills"));
    for (const s of c.skills.flatMap((g) => g.items)) expect(screen.getByRole("dialog")).toHaveTextContent(s);
    act(() => worldStore.openCard("experience"));
    for (const e of c.experience) expect(screen.getByRole("dialog")).toHaveTextContent(`${e.position}${e.company}, ${e.duration}`);
    act(() => worldStore.openCard("projects"));
    for (const p of c.projects) expect(screen.getByRole("link", { name: p.title })).toHaveAttribute("href", `/projects/${p.slug}`);
    await userEvent.click(screen.getByText("lang"));
  }
});

test("the card is named, announced and does not block the page", () => {
  show();
  act(() => void worldStore.enterGate("education"));
  const card = screen.getByRole("dialog", { name: en.education.institution });
  expect(card).toHaveAttribute("aria-modal", "false");
  expect(card).toHaveTextContent("Area 5, Education");
  expect(screen.getByRole("status")).toHaveTextContent(`Area 5, Education: ${en.education.institution}`);
});

test("the close button closes the card, and focus is never taken from the ride", async () => {
  show();
  act(() => void worldStore.enterGate("contact"));
  expect(document.body).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Close information" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("each newly opened card starts compact on touch screens", async () => {
  show();
  act(() => void worldStore.enterGate("skills"));
  await userEvent.click(screen.getByRole("button", { name: "Show details" }));
  expect(screen.getByRole("button", { name: "Hide details" })).toHaveAttribute("aria-expanded", "true");
  act(() => void worldStore.enterGate("projects"));
  expect(screen.getByRole("button", { name: "Show details" })).toHaveAttribute("aria-expanded", "false");
});
