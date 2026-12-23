// @vitest-environment node
import { expect, test } from "vitest";
import { createRecords } from "./records";

const shelf = (value: string | null = null) => {
  const kept = { value };
  return { kept, storage: () => ({ getItem: () => kept.value, setItem: (_: string, v: string) => void (kept.value = v) }) };
};

test("only a faster time becomes the record, and it survives a new visit", () => {
  const { storage } = shelf(), first = createRecords(storage);
  expect(first.best("race")).toBeNull();
  expect(first.save("race", 40)).toBe(true);
  expect(first.save("race", 41)).toBe(false);
  expect(first.save("race", 40)).toBe(false);
  expect(first.save("race", 35.5)).toBe(true);
  const later = createRecords(storage);
  expect(later.best("race")).toBe(35.5);
  expect(later.best("letters")).toBeNull();
});

test("without storage the record is kept for this visit", () => {
  const blocked = createRecords(() => {
    throw new Error("denied");
  });
  expect(blocked.save("race", 40)).toBe(true);
  expect(blocked.best("race")).toBe(40);
  expect(blocked.save("race", 50)).toBe(false);
});

test("damaged records count as none", () => {
  for (const bad of ["{", "null", "7", '{"race":"fast"}', '{"race":-3}', '{"race":null}']) {
    const { storage } = shelf(bad), records = createRecords(storage);
    expect(records.best("race")).toBeNull();
    expect(records.save("race", 40)).toBe(true);
    expect(records.best("race")).toBe(40);
  }
});
