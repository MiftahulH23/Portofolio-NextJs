// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { lanternTower, machineSolids, PLATE, TOWER } from "./machines";

const groups = (...sizes: number[]) => sizes.map((n, g) => ({ group: `G${g}`, items: Array.from({ length: n }, (_, i) => `${g}-${i}`) }));

test("every skill hangs on the ring of its group, and none is invented", () => {
  const { rings } = lanternTower(en.skills);
  expect(rings.map((r) => r.plates.filter((p) => p.title).map((p) => p.label))).toEqual(en.skills.map((g) => [g.group]));
  expect(rings.map((r) => r.plates.filter((p) => !p.title).map((p) => p.label))).toEqual(en.skills.map((g) => g.items));
});

test.each([[[8, 7, 3, 4]], [[1, 12]], [[14, 14]], [[3, 8, 1, 5, 4, 2]], [[1]]])("rings of %j names keep their plates apart and clear of the tower", (sizes) => {
  const { rings, height } = lanternTower(groups(...sizes));
  expect(rings).toHaveLength(sizes.length);
  expect(height).toBeCloseTo(sizes.length * TOWER.storey, 6);
  rings.forEach((r, i) => {
    const at = r.plates.map((p) => ({ x: Math.sin(p.angle) * r.radius, z: Math.cos(p.angle) * r.radius }));
    for (let a = 0; a < at.length; a++) for (let b = 0; b < a; b++) expect(Math.hypot(at[a].x - at[b].x, at[a].z - at[b].z)).toBeGreaterThan(PLATE.w + 0.1);
    expect(r.radius).toBeGreaterThan((TOWER.across / 2) * r.width + 0.8);
    expect(r.y).toBeGreaterThan(i * TOWER.storey);
    expect(r.y).toBeLessThan((i + 1) * TOWER.storey);
  });
});

test("the tower narrows upward, and neighbouring rings turn opposite ways", () => {
  const { rings } = lanternTower(en.skills);
  rings.slice(1).forEach((r, i) => {
    expect(r.width).toBeLessThan(rings[i].width);
    expect(r.width).toBeGreaterThan(0.6);
    expect(r.turn).toBe(-rings[i].turn);
  });
});

test("the tower's foot stops the bike all around", () => {
  const { skills } = machineSolids(en);
  for (let a = 0; a < 6.3; a += 0.3) expect(skills!.some((c) => Math.hypot(c.x - Math.sin(a) * 4, c.z - Math.cos(a) * 4) <= c.r)).toBe(true);
  for (const c of skills!) expect(Math.hypot(c.x, c.z) + c.r).toBeLessThan(6);
});
