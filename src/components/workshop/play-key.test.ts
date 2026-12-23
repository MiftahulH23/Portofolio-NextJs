import { afterEach, expect, test } from "vitest";
import { isPlayKey } from "./play-key";

afterEach(() => document.body.replaceChildren());
const press = (html: string, init: KeyboardEventInit = {}) => {
  document.body.innerHTML = html;
  let heard = false;
  const listen = (e: KeyboardEvent) => void (heard = isPlayKey(e));
  window.addEventListener("keydown", listen);
  (document.body.firstElementChild ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...init }));
  window.removeEventListener("keydown", listen);
  return heard;
};

test("Enter starts a game, and Space does not", () => {
  expect(press("")).toBe(true);
  expect(press("", { key: " " })).toBe(false);
});

test("a key held down or with another key does not", () => {
  expect(press("", { repeat: true })).toBe(false);
  expect(press("", { ctrlKey: true })).toBe(false);
});

test("buttons, links and text fields keep their own Enter; a chosen level does not", () => {
  for (const html of ["<button>Close</button>", "<a href='#'>Link</a>", "<input type='text'>", "<textarea></textarea>"]) expect(press(html), html).toBe(false);
  expect(press("<input type='radio'>")).toBe(true);
});
