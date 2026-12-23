// @vitest-environment node
import { Color } from "three";
import { expect, test } from "vitest";
import { age } from "./dusk/look";
import { PALETTE, workshopMaterial } from "./materials";

test("each name has one shared material in its aged color", () => {
  expect(workshopMaterial("brass")).toBe(workshopMaterial("brass"));
  expect(workshopMaterial("brass").color).toEqual(age(new Color(), PALETTE.brass.color));
  expect(workshopMaterial("brass")).not.toBe(workshopMaterial("steel"));
});

test("unknown material names fall back to cream", () => {
  expect(workshopMaterial("???")).toBe(workshopMaterial("paint_cream"));
  expect(workshopMaterial("toString")).toBe(workshopMaterial("paint_cream"));
});
