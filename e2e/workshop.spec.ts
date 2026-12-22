import { expect, test, type Page } from "@playwright/test";
import { shoreDistance, WATER_LEVEL } from "../src/world/workshop/island";

const state = (page: Page) => page.evaluate(() => window.__workshop!.state());

async function start(page: Page) {
  await page.goto("/bengkel");
  await page.getByRole("button", { name: "Start riding" }).click();
  await page.waitForFunction(() => window.__workshop, null, { timeout: 20_000 });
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
  expect(Object.fromEntries(models)).toEqual({ "/models/bike.glb": 200, "/models/lantern-tower.glb": 200, "/models/main-gate.glb": 200 });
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

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("touch controls show and nothing scrolls sideways", async ({ page }) => {
    await start(page);
    await expect(page.getByRole("button", { name: "Ride" })).toBeVisible();
    await expect(page.getByText(/^Profile · \d+ m$/)).toBeVisible();
    await expect(page.locator("canvas[aria-hidden=true]")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("the preview is not indexed", async ({ request }) => {
  expect(await (await request.get("/bengkel")).text()).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("bengkel");
});
