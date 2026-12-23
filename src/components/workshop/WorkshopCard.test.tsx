import { worldStore } from "@/world/store";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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

describe("how long a card stays", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms)), card = () => screen.queryByRole("dialog");
  const pin = () => screen.getByRole("button", { name: "Keep open" });

  test("it goes away by itself after five seconds", () => {
    show();
    act(() => void worldStore.enterGate("skills"));
    wait(4900);
    expect(card()).not.toBeNull();
    wait(200);
    expect(card()).toBeNull();
    // Passing by again shows it again.
    act(() => void worldStore.enterGate("skills"));
    expect(card()).not.toBeNull();
  });

  test("kept open, it stays until the next area, whose card goes by itself again", () => {
    show();
    act(() => void worldStore.enterGate("skills"));
    fireEvent.click(pin());
    expect(pin()).toHaveAttribute("aria-pressed", "true");
    wait(60000);
    expect(card()).not.toBeNull();
    act(() => void worldStore.enterGate("projects"));
    expect(pin()).toHaveAttribute("aria-pressed", "false");
    wait(5100);
    expect(card()).toBeNull();
  });

  test("let go again, it goes after another five seconds", () => {
    show();
    act(() => void worldStore.enterGate("skills"));
    fireEvent.click(pin());
    wait(9000);
    fireEvent.click(pin());
    wait(4900);
    expect(card()).not.toBeNull();
    wait(200);
    expect(card()).toBeNull();
  });

  test("while the mouse is over it, it waits", () => {
    show();
    act(() => void worldStore.enterGate("skills"));
    wait(3000);
    fireEvent.pointerEnter(card()!, { pointerType: "mouse" });
    wait(9000);
    expect(card()).not.toBeNull();
    fireEvent.pointerLeave(card()!, { pointerType: "mouse" });
    wait(1900);
    expect(card()).not.toBeNull();
    wait(300);
    expect(card()).toBeNull();
  });

  test("one that was asked for stays until the next area", () => {
    show();
    act(() => worldStore.openCard("experience"));
    expect(pin()).toHaveAttribute("aria-pressed", "true");
    wait(20000);
    expect(card()).not.toBeNull();
  });

  test("unfolding it on a phone keeps it open", () => {
    show();
    act(() => void worldStore.enterGate("skills"));
    fireEvent.click(screen.getByRole("button", { name: "Show details" }));
    wait(20000);
    expect(card()).not.toBeNull();
  });
});

test("it scrolls without a scrollbar", () => {
  show();
  act(() => void worldStore.enterGate("skills"));
  expect(screen.getByRole("region").className).toMatch(/scrollbar-width:none/);
});
