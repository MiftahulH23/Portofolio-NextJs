// @vitest-environment node
import { PlaneGeometry } from "three";
import { expect, test } from "vitest";
import { tiles } from "./tiles";

test("cutting a surface into tiles keeps every triangle, each in one small box", () => {
  for (const whole of [new PlaneGeometry(400, 400, 20, 20).rotateX(-Math.PI / 2), new PlaneGeometry(400, 400, 20, 20).rotateX(-Math.PI / 2).toNonIndexed()]) {
    const parts = tiles(whole, 4), count = (whole.index ?? whole.getAttribute("position")).count;
    expect(parts).toHaveLength(16);
    expect(parts.reduce((n, p) => n + p.getIndex()!.count, 0)).toBe(count);
    for (const p of parts) expect(p.boundingSphere!.radius).toBeLessThan(90);
  }
});
