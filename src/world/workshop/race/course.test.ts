// @vitest-environment node
import { expect, test } from "vitest";
import { en } from "@/content/en";
import { createLayout } from "../layout";
import { machineSolids } from "../machines";
import { createNet } from "../net";
import { RAMPS } from "../ramps";
import { createBest } from "./best";
import { COURSE } from "./course";
import { racingLine, ride } from "./pilot";
import { MEDALS } from "./race";

const net = createNet(), layout = createLayout(net, machineSolids(en)), tidy = racingLine(0.5);
/** Sprints in long bursts, and stops before the legs are empty. */
const wise = () => {
  let on = false;
  return ({ energy }: { energy: number }) => (on = on ? energy > 0.04 : energy > 0.4);
};
const time = (line: typeof tidy, sprints: Parameters<typeof ride>[2]) => {
  const { race, stuck } = ride(line, createBest(null), sprints, layout);
  if (race?.phase !== "over") throw new Error(`stuck before ${JSON.stringify(stuck)}`);
  return race.seconds;
};

test("sprinting wisely beats holding the button, which beats never sprinting", { timeout: 20_000 }, () => {
  const [best, held, slow] = [time(tidy, wise()), time(tidy, () => true), time(tidy, () => false)];
  expect(best).toBeLessThan(held - 0.8);
  expect(held).toBeLessThan(slow - 3);
});

test("bronze is for finishing well without a sprint, silver for sprinting, gold for a clean line too", { timeout: 20_000 }, () => {
  const best = time(tidy, wise());
  expect(time(racingLine(0), () => false)).toBeLessThan(MEDALS.bronze);
  expect(time(racingLine(0), () => false)).toBeGreaterThan(MEDALS.silver);
  expect(time(racingLine(0), () => true)).toBeLessThan(MEDALS.silver);
  expect(time(racingLine(0), () => true)).toBeGreaterThan(MEDALS.gold);
  expect(best).toBeLessThan(MEDALS.gold);
  expect(best).toBeGreaterThan(MEDALS.gold - 2);
});

test("no ramp throws a rider past a gate, and gates stand clear of what is built", () => {
  for (const g of COURSE) {
    for (const r of RAMPS) expect(Math.hypot(r.x - g.x, r.z - g.z)).toBeGreaterThan(20);
    const free = layout.solids.filter((s) => s.owner !== "arch").flatMap((s) => s.circles).filter((c) => {
      const along = (c.x - g.x) * g.dx + (c.z - g.z) * g.dz, across = Math.abs((c.x - g.x) * g.dz - (c.z - g.z) * g.dx);
      return Math.abs(along) < 4 + c.r && across < g.half + c.r;
    });
    expect(free).toEqual([]);
  }
});
