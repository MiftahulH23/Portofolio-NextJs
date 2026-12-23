import { expect, test, type Page } from "@playwright/test";
import { AREAS } from "../src/world/workshop/net";

const opening = (page: Page) => page.getByRole("region", { name: "Introduction" });
async function start(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Start riding" }).click();
  await expect(opening(page)).toBeHidden({ timeout: 20_000 });
}
async function openProfile(page: Page) {
  const a = AREAS[0];
  await page.evaluate(([x, z]) => window.__workshop!.tp(x, z - 9, 0), [a.x, a.z]);
  await page.keyboard.down("KeyW");
  await expect(page.getByRole("dialog", { name: "Miftahul Huda" })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up("KeyW");
}
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the opening is server-rendered with real content", async ({ request }) => {
  const html = await (await request.get("/")).text();
  for (const part of ["Miftahul Huda", "Start riding", 'href="/ringkas"', "application/ld+json", "Riau, Indonesia"]) expect(html).toContain(part);
  expect(html).not.toContain("noindex");
});

test.describe("touch device", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("neither the 3D code nor a model loads before Start", async ({ page }) => {
    const bodies: string[] = [], models: string[] = [];
    page.on("request", (r) => r.url().endsWith(".glb") && models.push(r.url()));
    page.on("response", async (r) => {
      if (r.url().endsWith(".js")) bodies.push(await r.text().catch(() => ""));
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);
    expect(bodies.some((b) => b.includes("WebGLRenderer"))).toBe(false);
    expect(models).toEqual([]);
    await page.getByRole("button", { name: "Start riding" }).click();
    await expect.poll(() => bodies.some((b) => b.includes("WebGLRenderer")), { timeout: 20_000 }).toBe(true);
  });

  test("a download that fails is told, with a way to try again and the compact version still there", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.route("**/*.js", (r) => r.abort());
    await page.getByRole("button", { name: "Start riding" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "The island couldn't load." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the compact version" })).toBeVisible();
    await page.unroute("**/*.js");
    await page.getByRole("button", { name: "Try again" }).tap();
    await page.getByRole("button", { name: "Start riding" }).tap();
    await expect(opening(page)).toBeHidden({ timeout: 20_000 });
  });

  for (const [name, width, height] of [["upright", 390, 844], ["sideways", 844, 390], ["small", 360, 640]] as const) {
    test(`the menu is within reach on a phone held ${name} and covers no other button`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await start(page);
      const menu = page.getByRole("button", { name: "More options" }), box = (await menu.boundingBox())!;
      for (const other of ["Start the race", "Ride", "Sprint"]) {
        const o = (await page.getByRole("button", { name: other, exact: true }).boundingBox())!;
        expect(box.x < o.x + o.width && o.x < box.x + box.width && box.y < o.y + o.height && o.y < box.y + box.height, other).toBe(false);
      }
      await menu.tap();
      await page.getByRole("switch", { name: "Sound" }).tap();
      await expect(page.getByRole("switch", { name: "Sound" })).not.toBeChecked();
      await expect(page.getByRole("link", { name: "Compact version" })).toBeInViewport({ ratio: 1 });
    });
  }
});

test("the language can be switched during the ride, with a card open", async ({ page }) => {
  await start(page);
  await openProfile(page);
  await page.getByRole("button", { name: "Switch language to Indonesian" }).click();
  await expect(page.getByRole("dialog")).toContainText("Area 1, Profil");
  await expect(page.getByRole("link", { name: "Versi ringkas" })).toBeVisible();
  // The keys still belong to the bike.
  await page.evaluate(() => window.__workshop!.tp(0, -30, 0));
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog")).toContainText("Area 1, Profil");
});

test("resizing mid-ride keeps working", async ({ page }) => {
  const errors = watch(page);
  await start(page);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openProfile(page);
  expect(errors).toEqual([]);
});

test("the compact version is one step away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open the compact version" }).click();
  await expect(page).toHaveURL(/\/ringkas$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Miftahul");
});

test("leaving for /ringkas and coming back starts a fresh ride", async ({ page }) => {
  const errors = watch(page);
  await start(page);
  await openProfile(page);
  await page.getByRole("link", { name: "Compact version" }).click();
  await expect(page).toHaveURL(/\/ringkas$/);
  await page.waitForTimeout(1500); // R3F forces a context loss ~500 ms after the canvas unmounts
  await page.getByRole("link", { name: "miftahul.dev" }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(opening(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await start(page);
  await openProfile(page);
  expect(errors).toEqual([]);
});

test("reduced motion recommends the compact version and hydrates without errors", async ({ page }) => {
  const errors = watch(page);
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText(/Reduced motion is enabled/)).toBeVisible();
  await page.waitForTimeout(1000);
  expect(errors).toEqual([]);
});

test("everything can be reached with the keyboard, and Enter on a button never starts a game", async ({ page }) => {
  await page.goto("/");
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent);
  const tabTo = async (name: string) => {
    for (let i = 0; i < 12 && !(await focused())?.startsWith(name); i++) await page.keyboard.press("Tab");
    expect(await focused()).toContain(name);
  };
  await expect(page.getByRole("button", { name: "Start riding" })).toBeEnabled();
  await tabTo("Start riding");
  await page.keyboard.press("Enter");
  await expect(opening(page)).toBeHidden({ timeout: 20_000 });
  await tabTo("Mute sound");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Turn sound on" })).toBeFocused();
  expect(await page.evaluate(() => window.__workshop!.race())).toBeNull();
  await tabTo("Start the race");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__workshop!.race()?.phase)).toBe("countdown");
});

test("a browser that refuses the 3D context says so and offers another try", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    // The check on the opening screen still succeeds; the scene's own canvas is in the page.
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: Parameters<typeof real>) {
      return this.isConnected && String(a[0]).startsWith("webgl") ? null : real.apply(this, a);
    } as typeof real;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start riding" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The island couldn't load." })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled();
});
