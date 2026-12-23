import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { GATE_KEYS } from "@/world/gates";
import { AREA_COLORS } from "@/components/workshop/shapes";
import { gateHex } from "./gate-color";

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const css = readFileSync("src/app/globals.css", "utf8"), token = (name: string) => css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6})`))![1];
const CARDS = ["ink-950", "ink-900", "ink-850", "ink-800"].map(token), DARK = "#1d191d";

test("the island's colours are readable on the compact version's dark cards, and dark words on them", () => {
  for (const color of [token("lantern"), ...GATE_KEYS.map(gateHex)]) for (const card of [...CARDS, "#050506"]) expect(contrast(color, card), `${color} on ${card}`).toBeGreaterThanOrEqual(4.5);
});

test("so are its greys and its warnings", () => {
  for (const name of ["ink-50", "ink-200", "ink-300", "danger"]) for (const card of CARDS) expect(contrast(token(name), card), `${name} on ${card}`).toBeGreaterThanOrEqual(4.5);
});

test("so are the panels on the island, even where the bright sky shines through them", () => {
  // 90% of the plate over a sky of nearly white.
  const over = `#${[1, 3, 5].map((i) => Math.round(parseInt(DARK.slice(i, i + 2), 16) * 0.9 + 0xf5 * 0.1).toString(16).padStart(2, "0")).join("")}`;
  for (const words of ["#f6ead6", "#f3b45c", "#f0b45a", "#ffb09a", ...GATE_KEYS.map(gateHex)]) expect(contrast(words, over), words).toBeGreaterThanOrEqual(4.5);
  expect(contrast("#231a16", "#f3b45c")).toBeGreaterThanOrEqual(4.5);
});

test("the numbers of the areas are readable on their colours", () => {
  for (const c of AREA_COLORS) expect(contrast("#fff5e0", `#${c.toString(16).padStart(6, "0")}`), c.toString(16)).toBeGreaterThanOrEqual(4.5);
});
