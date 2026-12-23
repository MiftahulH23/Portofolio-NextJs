// @vitest-environment node
import { expect, test } from "vitest";
import { inPlot, PLOTS } from "./fields";
import { riceIn } from "./rice";

test("rice stands in rows, inside its plot, denser when it is older", () => {
  const [young, ripe] = (["young", "ripe"] as const).map((c) => riceIn(PLOTS.find((p) => p.crop === c)!));
  expect(ripe.length).toBeGreaterThan(young.length);
  for (const p of PLOTS) {
    const rice = riceIn(p);
    expect(rice.length).toBeGreaterThan(80);
    expect(rice.length).toBeLessThan(420);
    for (const t of rice) {
      expect(inPlot(t.x, t.z, -0.2)).toBe(true);
      expect(t.y).toBeLessThan(p.level);
    }
    expect(riceIn(p)).toEqual(rice);
  }
});
