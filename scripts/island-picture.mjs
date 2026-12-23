// Renders public/world/island.jpg from the running dev server (needs window.__workshop).
import { chromium } from "@playwright/test";
import { statSync } from "node:fs";

const [base = "http://localhost:3000", out = "public/world/island.jpg"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", args: ["--force_high_performance_gpu", "--ignore-gpu-blocklist"] });
// Wider than the picture, so the rider ends up right of the middle and the words have room on the left.
const page = await browser.newPage({ viewport: { width: 2560, height: 1080 } });
await page.goto(base);
await page.getByRole("button", { name: /start riding|mulai bersepeda/i }).click();
await page.waitForFunction(() => window.__workshop, null, { timeout: 45_000 });
await page.addStyleTag({ content: "main > *:not(:has(canvas[data-engine])), main > * > *:not(:has(canvas[data-engine])), nextjs-portal { visibility: hidden !important }" });
await page.evaluate(() => window.__workshop.tp(124.5, -9, -0.55));
await page.waitForTimeout(3500);
for (const quality of [80, 72, 64, 56]) {
  await page.screenshot({ path: out, type: "jpeg", quality, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  if (statSync(out).size < 300 * 1024) break;
}
console.log(out, Math.round(statSync(out).size / 1024), "KB");
await browser.close();
