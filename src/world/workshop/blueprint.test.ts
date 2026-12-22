// @vitest-environment node
import { expect, test } from "vitest";
import { penAt, PIECES, ROWS, SHEET } from "./blueprint";

test("the pen never leaves the sheet and moves without jumps while it is down", () => {
  let last = penAt(0);
  for (let i = 1; i <= 5000; i++) {
    const pen = penAt(i / 5000);
    expect(Math.abs(pen.x)).toBeLessThanOrEqual(SHEET.w / 2);
    expect(Math.abs(pen.y)).toBeLessThanOrEqual(SHEET.h / 2);
    if (pen.down && last.down) expect(Math.hypot(pen.x - last.x, pen.y - last.y)).toBeLessThan(0.12);
    last = pen;
  }
});

test("each piece of the drawing appears when the pen has reached its end", () => {
  PIECES.forEach((p, i) => {
    if (i) expect(p.until).toBeGreaterThan(PIECES[i - 1].until);
    expect(penAt(p.until).x).toBeCloseTo(p.to[0], 3);
  });
  expect(PIECES.at(-1)!.until).toBeCloseTo(1);
});

test("every row of text is written from its first letter to its last", () => {
  ROWS.forEach((row, k) => {
    const pieces = PIECES.filter((p) => p.row === k);
    expect(pieces[0].from[0]).toBeCloseTo(row.x);
    expect(pieces.at(-1)!.to[0]).toBeCloseTo(row.x + row.w);
    expect(row.x + row.w).toBeLessThan(SHEET.w / 2);
  });
});
