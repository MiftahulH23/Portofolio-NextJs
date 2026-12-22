// @vitest-environment node
import { expect, test } from "vitest";
import { PALETTE, workshopMaterial } from "./materials";

test("each name has one shared material in its palette color", () => {
  expect(workshopMaterial("brass")).toBe(workshopMaterial("brass"));
  expect(workshopMaterial("brass").color.getHex()).toBe(PALETTE.brass.color);
  expect(workshopMaterial("brass")).not.toBe(workshopMaterial("steel"));
});

test("unknown material names fall back to cream", () => {
  expect(workshopMaterial("???")).toBe(workshopMaterial("paint_cream"));
  expect(workshopMaterial("toString")).toBe(workshopMaterial("paint_cream"));
});
