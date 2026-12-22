// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { assemblyLine, BOOTH, boxAt, lanternTower, machineSolids, PLATE, projectMachines, STATION, TOWER } from "./machines";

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

const jobs = (n: number) => Array.from({ length: n }, (_, i) => ({ company: `C${i}`, position: `P${i}`, duration: `Y${i}`, achievements: [] }));

test("one station per job, oldest first, with its real title and years", () => {
  const { stations } = assemblyLine(en.experience);
  expect(stations.map(({ title, org, years }) => ({ title, org, years }))).toEqual(
    [...en.experience].reverse().map((e) => ({ title: e.position, org: e.company, years: e.duration })),
  );
  stations.slice(1).forEach((s, i) => expect(s.x).toBeGreaterThan(stations[i].x));
});

test.each([1, 2, 3, 6])("a line of %i jobs fits on the level ground, and its stations stand apart", (n) => {
  const { length, stations, scale } = assemblyLine(jobs(n));
  expect(Math.hypot(length / 2, STATION.depth / 2)).toBeLessThan(12.2);
  stations.forEach((s, i) => {
    expect(Math.abs(s.x) + (STATION.width / 2) * scale).toBeLessThanOrEqual(length / 2);
    if (i) expect(s.x - stations[i - 1].x).toBeGreaterThan(STATION.width * scale);
  });
});

test("a box gains one tier at every station it passes", () => {
  const line = assemblyLine(en.experience);
  expect(boxAt(line, 0)).toEqual({ x: -line.length / 2, tiers: 0 });
  expect(boxAt(line, 1)).toEqual({ x: line.length / 2, tiers: line.stations.length });
  line.stations.forEach((s, i) => {
    const p = (s.x + line.length / 2) / line.length;
    expect(boxAt(line, p - 0.01).tiers).toBe(i);
    expect(boxAt(line, p + 0.01).tiers).toBe(i + 1);
  });
});

test("the assembly line stops the bike along its whole length", () => {
  const { experience } = machineSolids(en), { length } = assemblyLine(en.experience);
  for (let x = -length / 2; x <= length / 2; x += 0.25) for (const z of [-1, 0, 1]) expect(experience!.some((c) => Math.hypot(c.x - x, c.z - z) <= c.r)).toBe(true);
  for (const c of experience!) expect(Math.hypot(c.x, c.z) + c.r).toBeLessThan(15);
});

const works = (n: number) => Array.from({ length: n }, (_, i) => ({ ...en.projects[0], slug: `p${i}`, title: `T${i}` }));

test("each project has its own machine", () => {
  expect(projectMachines(en.projects).map((m) => [m.slug, m.kind])).toEqual([["sipresma", "awards"], ["lps", "sorter"], ["indogrosir-scm", "shelves"], ["esteh-scm", "tea"]]);
  expect(projectMachines(en.projects).map((m) => m.title)).toEqual(en.projects.map((p) => p.title));
});

test("an unknown project still gets a machine", () => {
  expect(projectMachines(works(1))[0].kind).toBe("shelves");
});

test.each([1, 2, 3, 4, 5, 6])("%i projects fit on level ground without touching, all turned to the road", (n) => {
  const list = projectMachines(works(n));
  expect(list).toHaveLength(n);
  list.forEach((m, i) => {
    expect(Math.hypot(m.x, m.z) + BOOTH).toBeLessThanOrEqual(12.2);
    expect(Math.cos(m.turn)).toBeGreaterThan(0.55);
    for (const o of list.slice(0, i)) expect(Math.hypot(m.x - o.x, m.z - o.z)).toBeGreaterThan(BOOTH * 2);
  });
});

test("project machines stop the bike", () => {
  const { projects } = machineSolids(en);
  for (const m of projectMachines(en.projects)) expect(projects!.some((c) => c.x === m.x && c.z === m.z && c.r >= BOOTH)).toBe(true);
});

test("the drafting table and the post tower stop the bike, on their own ground", () => {
  const { education, contact } = machineSolids(en);
  for (let x = -4.8; x <= 4.8; x += 0.3) for (const z of [-2, 0, 2]) expect(education!.some((c) => Math.hypot(c.x - x, c.z - z) <= c.r)).toBe(true);
  expect(contact!.some((c) => Math.hypot(c.x, c.z) + 3.5 <= c.r)).toBe(true);
  for (const c of [...education!, ...contact!]) expect(Math.hypot(c.x, c.z) + c.r).toBeLessThan(14);
});
