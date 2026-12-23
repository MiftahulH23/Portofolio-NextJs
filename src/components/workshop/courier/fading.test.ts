import { CylinderGeometry } from "three";
import { expect, test } from "vitest";
import { fading } from "./fading";

test("light fades from full to nothing, with a real number everywhere: one that is not turns the whole picture black", () => {
  const colors = Array.from(fading(new CylinderGeometry(3.4, 3.4, 1.6, 40, 4, true).translate(0, 0.4, 0), -0.4, 1.2, 1.6).getAttribute("color").array);
  expect(colors.every((c) => c >= 0 && c <= 1)).toBe(true);
  expect(Math.max(...colors)).toBeCloseTo(1);
  expect(Math.min(...colors)).toBeCloseTo(0);
});
