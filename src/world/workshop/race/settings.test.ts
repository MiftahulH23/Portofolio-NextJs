// @vitest-environment node
import { expect, test } from "vitest";
import { createSettings } from "./settings";

const shelf = (value: string | null = null) => {
  const kept = { value };
  return () => ({ getItem: () => kept.value, setItem: (_: string, v: string) => void (kept.value = v) });
};

test("the chosen level, the ghost and the best places are kept for the next visit", () => {
  const storage = shelf(), first = createSettings(storage);
  expect(first.get()).toEqual({ level: "easy", ghost: true, places: {} });
  first.set({ level: "hard", ghost: false });
  first.finished("hard", 3);
  first.finished("hard", 1);
  first.finished("hard", 2);
  expect(createSettings(storage).get()).toEqual({ level: "hard", ghost: false, places: { hard: 1 } });
});

test("damaged or blocked storage falls back to the defaults", () => {
  for (const bad of ["{", "null", "7", '{"level":"extreme","ghost":"yes","places":{"easy":9,"other":1}}', '{"places":null}']) {
    expect(createSettings(shelf(bad)).get()).toEqual({ level: "easy", ghost: true, places: {} });
  }
  const blocked = createSettings(() => {
    throw new Error("denied");
  });
  blocked.set({ level: "medium" });
  expect(blocked.get().level).toBe("medium");
});
