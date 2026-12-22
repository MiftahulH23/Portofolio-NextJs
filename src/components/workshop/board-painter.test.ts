// @vitest-environment node
import { expect, test } from "vitest";
import { getContent, getUi } from "@/content";
import { BOARDS } from "@/world/billboards";
import { BOARD } from "@/world/workshop/boards";
import { boardSheet, TEXT, type Measure } from "./board-painter";

/** A little wider than the real letters, so what fits here fits on the board. */
const measure: Measure = (text, size, weight, mono) => text.length * size * (mono ? 0.61 : weight >= 700 ? 0.57 : 0.54);
const faces = BOARDS.flatMap((b) => [b.front, b.back].map((face) => ({ face, form: b.form })));

test.each(["en", "id"] as const)("no text is cut off in either language (%s)", (lang) => {
  const content = getContent(lang), words = getUi(lang);
  for (const { face, form } of faces) {
    const { lines, cut } = boardSheet(face, form, content, words, measure), { w, h } = BOARD[form], name = `${face.design} ${form}`;
    expect.soft(cut, name).toEqual([]);
    expect(lines.length, name).toBeGreaterThan(3);
    for (const l of lines) {
      const wide = measure(l.text, l.size, l.weight, l.mono), left = l.center ? l.x - wide / 2 : l.x;
      expect.soft(l.size, `${name}: ${l.text}`).toBeGreaterThanOrEqual(TEXT);
      expect(left, `${name}: ${l.text}`).toBeGreaterThanOrEqual(0.3);
      expect.soft(left + wide, `${name}: ${l.text}`).toBeLessThanOrEqual(w - 0.3);
      expect.soft(l.y + l.size * 0.25, `${name}: ${l.text}`).toBeLessThanOrEqual(h - 0.4);
    }
    // Rows never run into each other.
    for (const a of lines) for (const b of lines) if (a !== b && Math.abs(a.y - b.y) < Math.min(a.size, b.size) * 0.9) {
      const span = (l: typeof a) => [l.center ? l.x - measure(l.text, l.size, l.weight, l.mono) / 2 : l.x, l.x + measure(l.text, l.size, l.weight, l.mono) / (l.center ? 2 : 1)];
      const [a0, a1] = span(a), [b0, b1] = span(b);
      expect.soft(a1 <= b0 || b1 <= a0, `${name}: "${a.text}" over "${b.text}"`).toBe(true);
    }
  }
});

test("letters are large enough to read from the road", () => {
  expect(TEXT).toBeGreaterThanOrEqual(0.45);
});
