import { expect, test, type Page } from "@playwright/test";
import { AREA_LINES } from "../src/world/workshop/areas";
import { COURSE, START_LINE } from "../src/world/workshop/race/course";
import { shoreDistance, WATER_LEVEL } from "../src/world/workshop/island";
import { boardOf, trace, turned } from "../src/world/workshop/flow/flow";
import { AREAS } from "../src/world/workshop/net";

const state = (page: Page) => page.evaluate(() => window.__workshop!.state());

async function start(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Start riding" }).click();
  await page.waitForFunction(() => window.__workshop, null, { timeout: 20_000 });
}

/** Puts the bike just before an area's line and rides over it. */
async function rideInto(page: Page, key: (typeof AREA_LINES)[number]["key"]) {
  const a = AREA_LINES.find((l) => l.key === key)!;
  await page.evaluate(([x, z, h]) => window.__workshop!.tp(x, z, h), [a.x - a.dx * 6, a.z - a.dz * 6, Math.atan2(a.dx, a.dz)]);
  await page.keyboard.down("KeyW");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up("KeyW");
}

test("the preview rides through the gate and climbs", async ({ page }) => {
  const errors: string[] = [];
  const models = new Map<string, number>();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().endsWith(".glb")) models.set(new URL(r.url()).pathname, r.status());
  });
  await start(page);
  // The road bends before the gate; from here it is straight ahead, between the posts.
  await page.evaluate(() => window.__workshop!.tp(111.7, -72, 0));
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(-50);
  expect((await state(page)).gateOpen).toBeGreaterThan(0.5);
  expect(Math.abs((await state(page)).bike.x - 111.7)).toBeLessThan(6);
  await page.keyboard.up("KeyW");

  await page.evaluate(() => window.__workshop!.tp(112.5, 70, 0.1));
  await expect.poll(async () => (await state(page)).y).toBeGreaterThan(2);
  const before = (await state(page)).y;
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).y, { timeout: 10_000 }).toBeGreaterThan(before + 0.5);
  await page.keyboard.up("KeyW");
  // What stands near this ride is fetched, and what is far away is not.
  expect([...models.values()].every((status) => status === 200)).toBe(true);
  expect([...models.keys()]).toEqual(expect.arrayContaining(["bike", "main-gate", "lantern-tower"].map((name) => `/models/${name}.glb`)));
  for (const far of ["post-tower", "project-machines"]) expect(models.has(`/models/${far}.glb`)).toBe(false);
  expect(errors).toEqual([]);
});

test("a missing bike model still gives a rideable preview", async ({ page }) => {
  await page.route("**/models/bike.glb", (r) => r.abort());
  await start(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(-69);
  await page.keyboard.up("KeyW");
  await expect(page.getByText("The island couldn't load.")).toBeHidden();
});

test("a corrupt bike model still gives a rideable preview", async ({ page }) => {
  await page.route("**/models/bike.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: "this is not a model" }));
  await start(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(-69);
  await page.keyboard.up("KeyW");
  await expect(page.getByText("The island couldn't load.")).toBeHidden();
});

test("riding toward the lake stops at the shore", async ({ page }) => {
  await start(page);
  await page.evaluate(() => window.__workshop!.tp(40, 70, Math.atan2(-40, -64)));
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(6000);
  await page.keyboard.up("KeyW");
  const { bike, y } = await state(page);
  expect(shoreDistance(bike.x, bike.z)).toBeGreaterThan(2.9);
  expect(shoreDistance(bike.x, bike.z)).toBeLessThan(6);
  expect(y).toBeGreaterThan(WATER_LEVEL);
});

test("the bridge can be crossed", async ({ page }) => {
  await start(page);
  await page.evaluate(() => window.__workshop!.tp(62, -22, Math.atan2(-38, -18)));
  await page.keyboard.down("KeyW");
  // The deck bends gently and the rails guide the bike along it.
  await expect.poll(async () => (await state(page)).y, { timeout: 15_000 }).toBeGreaterThan(3.7);
  await expect.poll(async () => (await state(page)).bike.x, { timeout: 25_000 }).toBeLessThan(-20);
  await page.keyboard.up("KeyW");
});

test("the minimap and the nearest area show", async ({ page }) => {
  await start(page);
  await expect(page.getByText(/^Profile · \d+ m$/)).toBeVisible();
  await expect(page.locator("canvas[aria-hidden=true]")).toBeInViewport({ ratio: 1 });
});

test("riding past an area opens its card, and again on the next pass", async ({ page }) => {
  await start(page);
  await rideInto(page, "skills");
  const card = page.getByRole("dialog", { name: "Technologies I work with" });
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // Clear of the line first, as after a lap.
  await page.evaluate(() => window.__workshop!.tp(112, -30, 0));
  await page.waitForTimeout(300);
  await rideInto(page, "skills");
  await expect(card).toBeVisible();
});

/** Puts the bike through one arch after another, up to the given one. */
async function rideArches(page: Page, upTo = COURSE.length) {
  const gates = COURSE.slice(0, upTo).map(({ x, z, dx, dz }) => ({ x, z, dx, dz }));
  for (const [i, g] of gates.entries()) {
    for (const d of [-1.5, 1.5]) {
      await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [g.x + g.dx * d, g.z + g.dz * d]);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    await page.waitForFunction((n) => {
      const race = window.__workshop!.race();
      return race?.phase === "over" || (race?.phase === "running" && race.next > n);
    }, i);
  }
}
const running = (page: Page) => page.waitForFunction(() => window.__workshop!.race()?.phase === "running", null, { timeout: 15_000 });

test("Enter starts the race after a countdown, the bell does not, R starts it over and Escape stops it", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("button", { name: "Start the race" })).toBeVisible();
  await page.keyboard.press("Digit3");
  await expect(page.getByRole("radio", { name: "Hard" })).toBeChecked();
  const { z } = (await state(page)).bike;
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__workshop!.race())).toBeNull();
  await page.keyboard.down("KeyW");
  await page.keyboard.press("Enter");
  const panel = page.getByRole("region", { name: "Dusk Race" });
  await expect(panel).toContainText("0/11");
  // Nobody leaves before the countdown is over.
  await page.waitForTimeout(800);
  expect((await state(page)).bike.z).toBeCloseTo(z, 1);
  await running(page);
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(z + 5);
  await page.keyboard.up("KeyW");
  await page.keyboard.press("KeyR");
  await page.waitForFunction(() => window.__workshop!.race()?.phase === "countdown");
  expect((await state(page)).bike.z).toBeCloseTo(z, 1);
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("button", { name: "Stop" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Start the race" })).toBeVisible();
});

test("the last arch ends the race, and the record is there on the next visit", async ({ page }) => {
  await start(page);
  await page.keyboard.press("Enter");
  await running(page);
  expect(await page.evaluate(() => window.__workshop!.rivals().length)).toBe(3);
  await rideArches(page);
  await expect(page.getByText("Gold medal", { exact: true })).toBeVisible();
  await expect(page.getByText("A new personal best!", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await start(page);
  await expect(page.getByText(/^Record 0:\d\d\.\d$/).filter({ visible: true })).toBeVisible();
});

test("a delivery starts at the post tower, waits for the rider, and ends with the fifth parcel", async ({ page }) => {
  await start(page);
  const post = AREAS.find((a) => a.key === "contact")!;
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [post.x + 8, post.z]);
  await expect(page.getByRole("button", { name: "Start delivering" })).toBeVisible();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("region", { name: "Post Run" });
  await expect(panel).toContainText("0/5");
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__workshop!.courier()!.phase)).toBe("plan");
  await page.keyboard.down("KeyW");
  await page.waitForFunction(() => window.__workshop!.courier()?.phase === "running");
  await page.keyboard.up("KeyW");
  for (let i = 0; i < 5; i++) {
    await page.evaluate((n) => {
      const s = window.__workshop!.courier()!.stops[n];
      window.__workshop!.tp(s.x, s.z, 0);
    }, i);
    await page.waitForFunction((n) => window.__workshop!.courier()!.done[n], i);
  }
  await expect(panel).toContainText("All delivered!");
  await page.keyboard.press("KeyR");
  await expect(panel).toContainText("0/5");
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("button", { name: "Stop" })).toBeHidden();
});

/** Draws the board of seed 0 and turns its pieces as the answer says, if wanted after running out of turns once. */
async function solveFlow(page: Page, wasteFirst = false) {
  const { answer, board, limit } = boardOf(1, 0), cell = page.getByRole("group", { name: "Board" }).getByRole("button"), left = page.getByTestId("turns");
  await page.getByRole("button", { name: "New puzzle" }).evaluate((b: HTMLButtonElement) => {
    const old = Math.random;
    Math.random = () => 0;
    b.click();
    Math.random = old;
  });
  await expect(left).toHaveText(String(limit));
  const free = board.tiles.findIndex((t) => t.station === null);
  if (wasteFirst) {
    for (let i = 0; i < limit; i++) await cell.nth(free).click();
    await expect(page.getByText("No turns left. Try the same board again.")).toBeVisible();
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(left).toHaveText(String(limit));
  }
  let now = board;
  for (const i of answer.flatMap((n, k) => Array.from({ length: n }, () => k))) {
    if (trace(now).done) break;
    now = turned(now, i);
    await cell.nth(i).click();
  }
}

test("the puzzle at the tower opens with Enter, is solved by turning pieces, and stays solved", async ({ page }) => {
  await start(page);
  const tower = AREAS.find((a) => a.key === "skills")!;
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [tower.x + 6, tower.z]);
  await expect(page.getByRole("button", { name: "Open the puzzle" })).toBeVisible();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Data Flow" });
  await expect(dialog).toBeVisible();
  const { x, z } = (await state(page)).bike;
  // The arrows walk over the board, not the bike over the island.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowUp");
  expect((await state(page)).bike).toMatchObject({ x, z });
  await solveFlow(page, true);
  await expect(dialog.getByText("The data arrives!")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await start(page);
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [tower.x + 6, tower.z]);
  await expect(page.getByText("1 of 3 solved")).toBeVisible();
});

test("the lanterns on the lake follow from the games, and Enter on the bridge celebrates all six", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bengkel:balap-pilihan", JSON.stringify({ level: "easy", ghost: true, places: { easy: 1, medium: 1, hard: 1 } }));
    localStorage.setItem("bengkel:kurir", JSON.stringify({ best: 20, spare: true }));
    if (!localStorage.getItem("bengkel:alur-2")) localStorage.setItem("bengkel:alur-2", "[1,2]");
  });
  const visit = async () => {
    await start(page);
    await page.evaluate(() => window.__workshop!.tp(-12, -41, 0.2));
  };
  await visit();
  const list = page.getByRole("region", { name: "Six Lanterns" });
  await expect(list).toContainText("5/6");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => window.__workshop!.fete())).toBe(0);
  await page.evaluate(() => localStorage.setItem("bengkel:alur-2", "[1,2,3]"));
  await visit();
  await expect(list).toContainText("6/6");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__workshop!.fete())).toBeGreaterThan(0);
  await expect(list).toBeHidden();
  await expect(list).toBeVisible({ timeout: 15_000 });
});

test("a train stops for a rider in its way and goes round one who stays, and stands aside for the race", async ({ page }) => {
  await start(page);
  const engine = () => page.evaluate(() => window.__workshop!.trains()[0][0]);
  await page.evaluate(() => {
    const w = window.__workshop!, c = w.trains()[0][0];
    w.tp(c.x + Math.sin(c.turn) * 14, c.z + Math.cos(c.turn) * 14, c.turn);
  });
  const { bike } = await state(page), gap = async () => (({ x, z }) => Math.hypot(x - bike.x, z - bike.z))(await engine());
  await expect.poll(gap).toBeLessThan(10);
  const still = await engine();
  await page.waitForTimeout(700);
  expect(Math.hypot((await engine()).x - still.x, (await engine()).z - still.z)).toBeLessThan(3);
  expect(await gap()).toBeGreaterThan(3);
  await expect.poll(gap, { timeout: 25_000 }).toBeGreaterThan(18);
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [START_LINE.x, START_LINE.z]);
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__workshop!.race()?.phase)).toBe("countdown");
  const stood = await engine();
  await page.waitForTimeout(1500);
  expect(await engine()).toEqual(stood);
});

test("without any machine model the areas and cards still work", async ({ page }) => {
  const errors: string[] = [];
  // That a model is missing is reported; nothing else may break.
  page.on("pageerror", (e) => !e.message.startsWith("Could not load /models/") && errors.push(e.message));
  await page.route("**/models/**", (r) => r.abort());
  await start(page);
  for (const key of ["education", "contact"] as const) {
    await rideInto(page, key);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [START_LINE.x, START_LINE.z]);
  await page.keyboard.press("Enter");
  await running(page);
  await rideArches(page, 2);
  await expect(page.getByText("The island couldn't load.")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the village is alive without the mosque's model, and its people make way and greet", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => !e.message.startsWith("Could not load /models/mosque") && errors.push(e.message));
  await page.route("**/models/mosque.glb", (r) => r.abort());
  await start(page);
  const student = () => page.evaluate(() => (({ x, z, v, greet, heading }) => ({ x, z, v, greet, heading }))(window.__workshop!.villagers().find((v) => v.look === "mother")!));
  const before = await student();
  await expect.poll(async () => Math.hypot((await student()).x - before.x, (await student()).z - before.z), { timeout: 15_000 }).toBeGreaterThan(2);
  // On foot, right in the way.
  await page.evaluate(() => {
    const v = window.__workshop!.villagers().find((w) => w.look === "mother")!;
    window.__workshop!.tp(v.x + Math.sin(v.heading) * 4, v.z + Math.cos(v.heading) * 4, v.heading + Math.PI);
  });
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => window.__workshop!.walk() !== null)).toBe(true);
  await page.keyboard.press("Space");
  expect((await student()).greet).toBeGreaterThan(0);
  const me = await page.evaluate(() => (({ x, z }) => ({ x, z }))(window.__workshop!.walk()!));
  for (let i = 0; i < 12; i++) {
    const p = await student();
    expect(Math.hypot(p.x - me.x, p.z - me.z)).toBeGreaterThan(0.7);
    await page.waitForTimeout(400);
  }
  await expect(page.getByText("The island couldn't load.")).toBeHidden();
  expect(errors).toEqual([]);
});

test("a card goes by itself, unless it is kept", async ({ page }) => {
  await start(page);
  await rideInto(page, "education");
  const card = page.getByRole("dialog");
  await expect(card).toBeHidden({ timeout: 8_000 });
  await rideInto(page, "contact");
  await card.getByRole("button", { name: "Keep open" }).click();
  await page.waitForTimeout(6_500);
  await expect(card).toBeVisible();
});

/** Puts the visitor in front of a resident. */
async function meet(page: Page, look: string) {
  await page.evaluate((look) => {
    const v = window.__workshop!.villagers().find((w) => w.look === look)!, d = 2.3;
    window.__workshop!.tp(v.x + Math.sin(v.heading) * d, v.z + Math.cos(v.heading) * d, v.heading + Math.PI);
  }, look);
}

test("on foot, a resident tells about work and opens its card; then a race starts as before", async ({ page }) => {
  await start(page);
  await meet(page, "banker");
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => window.__workshop!.walk() !== null)).toBe(true);
  await expect(page.getByRole("button", { name: "Talk to: Bank employee" })).toBeVisible();
  await page.keyboard.press("Enter");
  const bubble = page.getByRole("dialog", { name: "Bank employee" });
  await expect(bubble).toContainText("intern at Bank Riau Kepri Syariah");
  await page.keyboard.press("Enter");
  await expect(bubble).toContainText("from scratch");
  await bubble.getByRole("button", { name: "See the experience" }).click();
  await expect(bubble).toBeHidden();
  await expect(page.getByRole("dialog")).toContainText("Area 3, Experience");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => window.__workshop!.walk() === null)).toBe(true);
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [START_LINE.x, START_LINE.z]);
  await expect(page.getByRole("region", { name: "Dusk Race" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__workshop!.race() !== null)).toBe(true);
  expect(await page.evaluate(() => window.__workshop!.talk())).toBeNull();
});

test("walking away ends a talk, and a talk leads to its project", async ({ page }) => {
  await start(page);
  await meet(page, "cleaner");
  await expect(page.getByRole("button", { name: "Talk to: Street cleaner" })).toBeVisible();
  await page.keyboard.press("Enter");
  const bubble = page.getByRole("dialog", { name: "Street cleaner" });
  await expect(bubble).toBeVisible();
  await meet(page, "student");
  await expect(bubble).toBeHidden();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "See the project" }).click();
  await expect(page).toHaveURL(/\/projects\/sipresma/);
});

test("a car waits for a rider in its way without touching, and the officer shows the way to the projects", async ({ page }) => {
  await start(page);
  expect(await page.evaluate(() => window.__workshop!.trains().length)).toBe(10);
  const car = () => page.evaluate(() => window.__workshop!.trains()[5][0]);
  await page.evaluate(() => {
    const w = window.__workshop!, c = w.trains()[5][0];
    w.tp(c.x + Math.sin(c.turn) * 13, c.z + Math.cos(c.turn) * 13, c.turn);
  });
  const { bike } = await state(page), gap = async () => (({ x, z }) => Math.hypot(x - bike.x, z - bike.z))(await car());
  await expect.poll(gap).toBeLessThan(10.5);
  let least = Infinity;
  await expect.poll(async () => {
    const now = await gap();
    least = Math.min(least, now);
    return now;
  }, { timeout: 25_000 }).toBeGreaterThan(18);
  expect(least).toBeGreaterThan(2);
  const after = (await state(page)).bike;
  expect(Math.hypot(after.x - bike.x, after.z - bike.z)).toBeLessThan(0.3);
  await meet(page, "police");
  await expect(page.getByRole("button", { name: "Talk to: Traffic officer" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Traffic officer" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Cross this bridge, then turn left.", { exact: false })).toBeVisible();
});

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("there is less traffic, and everybody with something to tell is there", async ({ page }) => {
    await start(page);
    await expect.poll(() => page.evaluate(() => window.__workshop!.trains().length)).toBe(7);
    const looks = await page.evaluate(() => window.__workshop!.villagers().map((v) => v.look));
    expect(looks).toEqual(expect.arrayContaining(["tea", "cleaner", "imam", "student", "banker", "paddy", "harvester", "guard", "police"]));
  });

  test("touch controls show and nothing scrolls sideways", async ({ page }) => {
    await start(page);
    await expect(page.getByRole("button", { name: "Ride" })).toBeVisible();
    await expect(page.getByText(/^Profile · \d+ m$/)).toBeVisible();
    await expect(page.locator("canvas[aria-hidden=true]")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("talking works by touch, clear of the controls", async ({ page }) => {
    await start(page);
    await meet(page, "tea");
    await page.getByRole("button", { name: "Talk to: Iced tea seller" }).tap();
    const bubble = page.getByRole("dialog", { name: "Iced tea seller" }), ride = (await page.getByRole("button", { name: "Ride" }).boundingBox())!;
    await bubble.getByRole("button", { name: "Next" }).tap();
    await bubble.getByRole("button", { name: "Next" }).tap();
    await expect(bubble.getByRole("link", { name: "See the project" })).toBeInViewport({ ratio: 1 });
    const box = (await bubble.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(ride.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await bubble.getByRole("button", { name: "Close conversation" }).tap();
    await expect(bubble).toBeHidden();
  });

  test("cards work on a phone without covering the controls", async ({ page }) => {
    await start(page);
    await rideInto(page, "projects");
    const card = page.getByRole("dialog");
    // It slides in first.
    await page.waitForTimeout(500);
    const covers = async () => {
      const [c, b] = [(await card.boundingBox())!, (await page.getByRole("button", { name: "Ride" }).boundingBox())!];
      return c.x < b.x + b.width && b.x < c.x + c.width && c.y < b.y + b.height && b.y < c.y + c.height;
    };
    expect(await covers()).toBe(false);
    await card.getByRole("button", { expanded: false }).click();
    await expect(card.getByText("Student Achievement Information System")).toBeVisible();
    expect(await covers()).toBe(false);
    await card.getByRole("button", { name: "Close" }).click();
    await expect(card).toBeHidden();
  });
});

for (const [name, width, height] of [["a phone", 390, 844], ["a small phone", 375, 667], ["a phone held sideways", 844, 390], ["a laptop", 1280, 720]] as const) {
  test(`the largest puzzle board fits on ${name} with its buttons`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    const tower = AREAS.find((a) => a.key === "skills")!;
    await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [tower.x + 6, tower.z]);
    await page.getByRole("button", { name: "Open the puzzle" }).click();
    await page.getByRole("radio", { name: "Level 3" }).check({ force: true });
    const dialog = page.getByRole("dialog", { name: "Data Flow" });
    expect(await dialog.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(1);
    for (const button of ["Start over", "New puzzle", "Close"]) await expect(dialog.getByRole("button", { name: button })).toBeInViewport({ ratio: 1 });
    // Wide enough for a finger.
    expect((await dialog.getByRole("group", { name: "Board" }).getByRole("button").first().boundingBox())!.width).toBeGreaterThan(40);
  });
}

test.describe("phone held sideways", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test("the race can be ridden by touch without anything covering anything", async ({ page }) => {
    await start(page);
    await page.getByRole("radio", { name: "Medium" }).tap();
    await page.getByRole("button", { name: "Start the race" }).tap();
    const panel = page.getByRole("region", { name: "Dusk Race" }), sprint = page.getByRole("button", { name: "Sprint" });
    await expect(panel).toContainText("0/11");
    const box = (await panel.boundingBox())!, fast = (await sprint.boundingBox())!, ride = (await page.getByRole("button", { name: "Ride" }).boundingBox())!;
    // The rider is in the middle of the screen.
    expect(box.x + box.width).toBeLessThan(844 / 2 - 60);
    expect(box.y + box.height).toBeLessThan(300);
    expect(fast.y + fast.height).toBeLessThanOrEqual(ride.y);
    await running(page);
    await sprint.dispatchEvent("pointerdown", { pointerId: 1 });
    await page.waitForFunction(() => {
      const race = window.__workshop!.race();
      return race?.phase === "running" && race.energy < 0.8;
    });
    await sprint.dispatchEvent("pointerup", { pointerId: 1 });
    await panel.getByRole("button", { name: "Stop" }).tap();
    await expect(panel.getByRole("button", { name: "Stop" })).toBeHidden();
  });

  test("the card stays beside the bike and clear of the map and the buttons", async ({ page }) => {
    await start(page);
    await rideInto(page, "projects");
    const card = page.getByRole("dialog");
    await page.waitForTimeout(500);
    const clear = async () => {
      const c = (await card.boundingBox())!, ride = (await page.getByRole("button", { name: "Ride" }).boundingBox())!;
      // The bike rides in the middle of the screen; the map ends 110 pixels from the top.
      expect(c.x).toBeGreaterThan(844 / 2 + 40);
      expect(c.y).toBeGreaterThan(110);
      expect(c.y + c.height).toBeLessThanOrEqual(ride.y);
    };
    await clear();
    await card.getByRole("button", { expanded: false }).click();
    await expect(card.getByText("Student Achievement Information System")).toBeVisible();
    await clear();
  });
});

test("old links to the preview lead to the front page", async ({ page }) => {
  await page.goto("/bengkel");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Start riding" })).toBeVisible();
});

const walker = (page: Page) => page.evaluate(() => window.__workshop!.walk());

test("F gets off the bike; on foot an area opens its card, and the race starts back on the bike", async ({ page }) => {
  await start(page);
  const a = AREA_LINES.find((l) => l.key === "skills")!;
  await page.evaluate(([x, z, h]) => window.__workshop!.tp(x, z, h), [a.x - a.dx * 5, a.z - a.dz * 5, Math.atan2(a.dx, a.dz)]);
  await page.keyboard.press("KeyF");
  await page.waitForFunction(() => window.__workshop!.walk());
  const parked = (await state(page)).bike;
  await page.keyboard.down("KeyW");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up("KeyW");
  expect((await state(page)).bike).toMatchObject({ x: parked.x, z: parked.z });
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyF");
  await page.waitForFunction(() => !window.__workshop!.walk());

  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z, 0), [START_LINE.x, START_LINE.z]);
  await page.keyboard.press("KeyF");
  await page.waitForFunction(() => window.__workshop!.walk());
  await page.keyboard.press("Enter");
  await running(page);
  await page.keyboard.press("KeyF");
  expect(await walker(page)).toBeNull();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true });
  test("a button gets off and on, and the walk button walks", async ({ page }) => {
    await start(page);
    await page.getByRole("button", { name: "Get off" }).tap();
    await page.waitForFunction(() => window.__workshop!.walk());
    const from = (await walker(page))!, walk = page.getByRole("button", { name: "Walk" });
    await walk.dispatchEvent("pointerdown", { pointerId: 5 });
    await expect.poll(async () => { const w = (await walker(page))!; return Math.hypot(w.x - from.x, w.z - from.z); }, { timeout: 15_000 }).toBeGreaterThan(1);
    await walk.dispatchEvent("pointerup", { pointerId: 5 });
    await page.getByRole("button", { name: "Get on" }).tap();
    await page.waitForFunction(() => !window.__workshop!.walk());
  });
});
