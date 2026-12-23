// Renders src/app/opengraph-image.jpg, the picture shown when the site is shared, from public/world/island.jpg.
import { chromium } from "@playwright/test";
import { readFileSync, statSync } from "node:fs";

const out = "src/app/opengraph-image.jpg", picture = readFileSync("public/world/island.jpg").toString("base64");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&display=block">
<body style="margin:0;height:630px;display:flex;flex-direction:column;justify-content:center;gap:22px;padding-left:72px;box-sizing:border-box;color:#fff1dc;font-family:'Bricolage Grotesque';background:linear-gradient(to right,rgba(30,19,25,.94) 18%,rgba(30,19,25,.75) 44%,rgba(30,19,25,0) 74%),url(data:image/jpeg;base64,${picture}) 60% 40%/cover">
<div style="font-size:104px;font-weight:800;line-height:.92;letter-spacing:-.035em">Miftahul<br>Huda</div><div style="font-size:32px;font-weight:600;color:#f6cf94">Full-stack web developer<br>in Riau, Indonesia</div>`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, type: "jpeg", quality: 84 });
console.log(out, Math.round(statSync(out).size / 1024), "KB");
await browser.close();
