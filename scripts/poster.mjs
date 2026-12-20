import { chromium } from "@playwright/test";
import sharp from "sharp";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 480, height: 950 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  await p.goto("http://127.0.0.1:3912/?poster");
  await p.waitForSelector(".shell canvas[data-engine]");
  await p.waitForFunction(() => document.body.dataset.title === "ready");
  await p.addStyleTag({
    content:
      ".nav,.locator,.controls,.loading,.guide,.blast,.zap{display:none!important}",
  });
  await p.waitForTimeout(500);
  const buf = await p.screenshot({
    clip: { x: 0, y: 205, width: 480, height: 549 },
  });
  await sharp(buf).webp({ quality: 91 }).toFile("public/arrival.webp");
} finally {
  await b.close();
}
