import { expect, test, type Page } from "@playwright/test";
import { AREA_LINES } from "../src/world/workshop/areas";
import { COURSE, START_LINE } from "../src/world/workshop/race/course";
import { shoreDistance, WATER_LEVEL } from "../src/world/workshop/island";
import { AREAS } from "../src/world/workshop/net";

const state = (page: Page) => page.evaluate(() => window.__workshop!.state());

async function start(page: Page) {
  await page.goto("/bengkel");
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
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(-50);
  expect((await state(page)).gateOpen).toBeGreaterThan(0.5);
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
  await expect(page.getByText("The preview couldn't load.")).toBeHidden();
});

test("a corrupt bike model still gives a rideable preview", async ({ page }) => {
  await page.route("**/models/bike.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: "this is not a model" }));
  await start(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).bike.z, { timeout: 15_000 }).toBeGreaterThan(-69);
  await page.keyboard.up("KeyW");
  await expect(page.getByText("The preview couldn't load.")).toBeHidden();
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

test("the bell starts the race after a countdown, R starts it over and Escape stops it", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("button", { name: "Start the race" })).toBeVisible();
  await page.keyboard.press("Digit3");
  await expect(page.getByRole("radio", { name: "Hard" })).toBeChecked();
  const { z } = (await state(page)).bike;
  await page.keyboard.down("KeyW");
  await page.keyboard.press("Space");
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
  await page.keyboard.press("Space");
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
  await page.keyboard.press("Space");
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
  await page.keyboard.press("Space");
  await running(page);
  await rideArches(page, 2);
  await expect(page.getByText("The preview couldn't load.")).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("touch controls show and nothing scrolls sideways", async ({ page }) => {
    await start(page);
    await expect(page.getByRole("button", { name: "Ride" })).toBeVisible();
    await expect(page.getByText(/^Profile · \d+ m$/)).toBeVisible();
    await expect(page.locator("canvas[aria-hidden=true]")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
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

test("the preview is not indexed", async ({ request }) => {
  expect(await (await request.get("/bengkel")).text()).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("bengkel");
});
