// @vitest-environment node
import { expect, test } from "vitest";
import { liftFor } from "./card-lift";

test("a card over the middle of the screen moves the view up until the wheels are clear of it", () => {
  // Phone and upright tablet with the card unfolded. The wheels stand at 72% of the height.
  for (const [w, h, left, top] of [[390, 844, 12, 381], [768, 1024, 356, 481]]) {
    const lift = liftFor({ left, right: w - 12, top }, w, h);
    expect((0.72 - lift) * h).toBeLessThan(top);
    // The helmet, at 49%, stays below the panels at the top.
    expect((0.49 - lift) * h).toBeGreaterThan(150);
  }
});

test("a card below the bike or beside it leaves the view alone", () => {
  expect(liftFor({ left: 12, right: 378, top: 695 }, 390, 844)).toBe(0);
  expect(liftFor({ left: 474, right: 832, top: 126 }, 844, 390)).toBe(0);
  expect(liftFor({ left: 612, right: 1012, top: 338 }, 1024, 768)).toBe(0);
});
