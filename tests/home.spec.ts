import { test, expect, chromium } from "@playwright/test";
import { gzipSync } from "node:zlib";
import fs from "node:fs";
// Cloud runners without hardware acceleration can take multiple seconds per frame.
const budget = (ms: number) => (process.env.CI ? ms * 4 : ms);
test.beforeEach(async ({ page }) => {
  if (!process.env.CI) return;
  page.on("pageerror", (e) => console.error(e.message));
  // Exercise the shipped low tier on a software GPU. Keep all content intact.
  await page.route("**/api/site", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.config.tier = "low";
    await route.fulfill({ response, json });
  });
});
test("portfolio", async ({ page }) => {
  const tag = process.env.PASS || "final",
    base = "docs/evidence/" + tag;
  const errors: string[] = [];
  page.on("pageerror", (err) => {
    console.error(err.message);
    errors.push(err.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text().slice(0, 450));
      errors.push(m.text().slice(0, 450));
    }
  });
  const files = new Map<string, number>(),
    jobs: Promise<void>[] = [];
  page.on("response", (r) => {
    if (r.url().split("?")[0].endsWith(".js"))
      jobs.push(
        r
          .body()
          .then((b) => {
            files.set(r.url(), gzipSync(b).length);
          })
          .catch(() => {}),
      );
  });
  await page.goto("/");
  await expect(page.locator("h1").first()).toHaveText(/ROBIUL/i);
  const src = await page.evaluate(() =>
    [...document.scripts].map((s) => s.src),
  );
  if (tag !== "M0") {
    await page.waitForSelector("canvas[data-engine]", {
      timeout: budget(30000),
    });
    await page.waitForFunction(() => document.body.dataset.title === "ready");
    await page.waitForTimeout(1550);
  }
  await page.screenshot({ path: base + ".png" });
  await Promise.all(jobs);
  const stats = async () =>
    page.evaluate(() => Reflect.get(window, "driveStats") ?? {});
  const data = {
    tag,
    initialJS: [...files]
      .filter(([p]) => src.includes(p))
      .reduce((s, [, n]) => s + n, 0),
    jsRequested: [...files.values()].reduce((s, n) => s + n, 0),
    studio: await stats(),
    world: {},
  };
  if (tag === "M1" || tag === "final") {
    await page.getByLabel("Rotate right").click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: base + "-angle.png" });
    await page.mouse.move(500, 410);
    await page.mouse.down();
    await page.mouse.move(182, 433, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: base + "-orbit.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: base + "-phone.png" });
    await page.setViewportSize({ width: 1360, height: 820 });
  }
  if (!["M0", "M1"].includes(tag)) {
    await page.getByRole("button", { name: "Enter world" }).click();
    await page.waitForSelector(".curtain", {
      state: "detached",
      timeout: budget(45000),
    });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: base + "-park.png" });
    await page.keyboard.down("w");
    await page.waitForFunction(
      () => Math.abs(Reflect.get(window, "driveStats").speed) > 1,
      undefined,
      { timeout: budget(15000) },
    );
    await page.keyboard.up("w");
    data.world = await stats();
    await page.keyboard.press("r");
    if (tag === "M6" || tag === "final") {
      await page.keyboard.press("h");
      await page.keyboard.press("m");
      await expect(page.getByTitle("Toggle sound (M)")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(await page.evaluate(() => localStorage.muted)).toBe("true");
      await page.keyboard.press("m");
      await expect(page.getByTitle("Toggle sound (M)")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    if (["M5", "final"].includes(tag)) {
      const cat = page.getByLabel("Talk to guide");
      await cat.click({ clickCount: 3 });
      await expect(page.locator(".guide small")).toContainText("SPARK");
      await page.getByText("Controls", { exact: true }).click();
      await page.waitForTimeout(2350);
      await page.screenshot({ path: base + "-guide.png" });
      await page.getByLabel("Close guide").click();
    }
    if (["M3", "M9", "final"].includes(tag)) {
      await page.getByText("Auto tour", { exact: true }).first().click();
      await page.waitForSelector("article.sign", { timeout: budget(55000) });
      await expect(page.locator("article.sign h2")).toHaveText("Harvest Gold");
      await page.waitForTimeout(1100);
      await page.screenshot({ path: base + "-project.png" });
      await page.getByText("Drive on →").first().click();
      await page
        .getByRole("button", { name: "Skills", exact: true })
        .first()
        .click();
      await page.waitForSelector("article.sign", { timeout: budget(55000) });
      await expect(page.locator("article.sign h2")).toHaveText("Skill drop", {
        timeout: budget(35000),
      });
      await page.waitForTimeout(3200);
      await page.screenshot({ path: base + "-skills.png" });
    }
  }
  if (["M7", "final"].includes(tag)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1100);
    const stick = page.getByLabel("Drive joystick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    await page.mouse.move(box.x + 50, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(box.x + 50, box.y);
    await page.waitForTimeout(1250);
    await page.screenshot({ path: base + "-touch.png" });
    await page.mouse.up();
    await page.getByText("Studio", { exact: true }).first().click();
    await page.waitForSelector(".call");
    await page.waitForTimeout(3000);
    await page.screenshot({ path: base + "-return.png" });
  }
  console.log(data);
  fs.writeFileSync(base + ".json", JSON.stringify(data, null, 2));
  expect(errors).toEqual([]);
});
test("admin is closed without a session and local preview can undo", async ({
  page,
  request,
}) => {
  expect(
    (await request.post("/api/admin", { data: { action: "read" } })).ok(),
  ).toBeFalsy();
  await page.goto("/admin");
  const b = page.getByText("Try local editor");
  if (
    (await b.isVisible({ timeout: budget(2000) })) ||
    (await b
      .waitFor({ timeout: budget(4000) })
      .then(() => true)
      .catch(() => false))
  ) {
    await b.click();
    await page.locator("#name").fill("TEST NAME");
    await page.getByText("Undo", { exact: true }).click();
    await expect(page.locator("#name")).toHaveValue("ROBIUL HASSAN OMIO");
    await expect(page.getByText("Publish", { exact: true })).toBeDisabled();
    await page.getByText("Save draft").click();
    await expect(page.getByText("Draft saved in this tab")).toBeVisible();
    await page.frameLocator("iframe").locator(".call").waitFor();
    await page.waitForTimeout(3100);
    await page.screenshot({ path: "docs/evidence/admin.png" });
  }
});
test("courses require a session and public data is clean", async ({
  page,
  request,
}) => {
  expect((await request.post("/api/courses", { data: {} })).ok()).toBe(false);
  const data = await (await request.get("/api/site")).json();
  expect(
    data.items.filter((x: { kind: string }) => x.kind === "course"),
  ).toHaveLength(0);
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: "Courses" })).toBeVisible();
  await page.screenshot({ path: "docs/evidence/courses.png" });
});
test("pages, truck inspector, sound sketch and narrow layout", async ({
  page,
}) => {
  for (const slug of ["work", "about", "contact", "privacy"]) {
    await page.goto("/" + slug);
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForTimeout(850);
    await page.screenshot({
      path: "docs/evidence/" + slug + ".png",
      fullPage: true,
    });
    if (slug === "work") {
      await page.locator(".synth button").first().click();
      await expect(page.locator(".synth button").first()).toHaveAttribute(
        "data-on",
        "true",
      );
    }
    await page.setViewportSize({ width: 360, height: 780 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBeTruthy();
    await page.setViewportSize({ width: 1360, height: 820 });
  }
  await page.goto("/garage/index.html");
  await page.waitForFunction(() => Reflect.has(window, "f100"));
  await page.locator("#power").click();
  await page.waitForFunction(
    () => Reflect.get(window, "f100").state === "IDLE",
  );
});
test("phone viewport, quick entry and manual safety", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "docs/evidence/arrival.png" });
  await page.getByRole("button", { name: /Enter showroom/ }).click();
  await page.waitForFunction(() => document.body.dataset.title === "ready");
  await page.waitForTimeout(2400);
  await page.screenshot({ path: "docs/evidence/phone.png" });
  const metrics = await page.evaluate(() => Reflect.get(window, "driveStats"));
  expect(metrics.low).toBe(true);
  expect(metrics.calls).toBeLessThanOrEqual(80);
  await page.getByLabel("Menu", { exact: true }).click();
  await expect(page.getByText("Safe effects", { exact: false })).toBeDisabled();
  await page.getByText("Skills", { exact: true }).last().click();
  await page.waitForSelector("article.sign", { timeout: budget(45000) });
  await page.waitForTimeout(2000);
  await expect(page.getByText("Skill drop")).toBeVisible();
  const result = {
    studio: metrics,
    world: await page.evaluate(() => Reflect.get(window, "driveStats")),
  };
  await page.screenshot({ path: "docs/evidence/phone-skills.png" });
  fs.writeFileSync("docs/evidence/phone.json", JSON.stringify(result, null, 2));
});
test("complete automatic itinerary", async ({ page }) => {
  await page.goto("/?play");
  await page.getByText("Auto tour", { exact: true }).first().click();
  for (const heading of [
    "Harvest Gold",
    "Signal Garden",
    "Dune Circuit",
    "Skill drop",
  ]) {
    await expect(page.locator("article.sign h2")).toHaveText(heading, {
      timeout: budget(30000),
    });
    await page.waitForTimeout(800);
  }
  await expect(
    page.getByText("Auto tour", { exact: true }).first(),
  ).toBeVisible({ timeout: budget(14000) });
});
test("studio orbit, scroll and truck pointer input", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.body.dataset.title === "ready");
  await page.waitForTimeout(1200);
  await page.mouse.wheel(0, 420);
  await expect(page.locator(".fly h2")).toBeVisible();
  await page.mouse.wheel(0, -650);
  await expect(page.locator(".fly h2")).toBeHidden();
  await page.mouse.click(679, 474, { button: "right" });
  await expect(
    page.getByText("Auto tour", { exact: true }).first(),
  ).toBeVisible({ timeout: budget(25000) });
});
test("visitor sign-in options and closed owner setup without server credentials", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: "Sign in", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/login$/);
  for (const provider of ["Google", "GitHub", "Facebook"]) {
    await expect(
      page.getByRole("button", { name: "Continue with " + provider }),
    ).toBeVisible();
  }
  await page.screenshot({ path: "docs/evidence/login.png" });
  const setup = await (await request.get("/api/admin/setup")).json();
  expect(Object.keys(setup)).toEqual(["open"]);
  if (!process.env.SUPABASE_SECRET_KEY) expect(setup.open).toBe(false);
  await page.getByRole("link", { name: "Admin sign in ↗" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
  if (!setup.open)
    await expect(page.getByText("Set up the first admin")).toHaveCount(0);
});
for (const allowed of [true, false]) {
  test.describe(
    allowed ? "Autoplay allowed" : "Simulated gesture restriction",
    () => {
      test("music follows loading, browser policy and saved mute", async ({
        baseURL,
        channel,
      }) => {
        const browser = await chromium.launch({
          channel,
          args: [
            ...(process.env.CI
              ? ["--use-angle=swiftshader", "--enable-webgl"]
              : []),
            "--autoplay-policy=" +
              (allowed
                ? "no-user-gesture-required"
                : "document-user-activation-required"),
          ],
        });
        try {
          const page = await browser.newPage({
            baseURL: process.env.AUDIO_TEST_URL || baseURL,
            viewport: { width: 1360, height: 820 },
          });
          await page.addInitScript((allow: boolean) => {
            // Headless Chrome sometimes permits autoplay even with a strict
            // policy. Hold the real Web Audio graph suspended until input.
            let interacted = allow;
            if (!allow) {
              window.addEventListener(
                "pointerdown",
                (e) => {
                  if (e.isTrusted) interacted = true;
                },
                { capture: true },
              );
              const resume = AudioContext.prototype.resume;
              AudioContext.prototype.resume = function () {
                return interacted ? resume.call(this) : this.suspend();
              };
            }
            const original = AudioContext.prototype.createGain;
            AudioContext.prototype.createGain = function () {
              const node = original.call(this);
              if (!Reflect.has(window, "hasMusic")) {
                if (!interacted) void this.suspend();
                const probe = this.createAnalyser();
                node.connect(probe);
                const samples = new Float32Array(probe.fftSize);
                Reflect.set(window, "hasMusic", () => {
                  probe.getFloatTimeDomainData(samples);
                  return (
                    this.state === "running" &&
                    samples.some((n) => Math.abs(n) > 0.0008)
                  );
                });
              }
              return node;
            };
          }, allowed);
          await page.goto("/");
          const toggle = page.getByTitle("Toggle sound (M)");
          await page.waitForFunction(
            () => document.body.dataset.title === "ready",
          );
          if (!allowed) {
            await expect(toggle).toHaveAttribute("aria-pressed", "false");
            await page.getByLabel("Rotate right").click();
          }
          await expect(toggle).toHaveAttribute("aria-pressed", "true");
          await page.waitForFunction(() => Reflect.get(window, "hasMusic")?.());
          await page.keyboard.press("m");
          await expect(toggle).toHaveAttribute("aria-pressed", "false");
          await page.reload();
          await page.waitForFunction(
            () => document.body.dataset.title === "ready",
          );
          await page.getByLabel("Rotate right").click();
          await expect(toggle).toHaveAttribute("aria-pressed", "false");
          await toggle.click();
          await expect(toggle).toHaveAttribute("aria-pressed", "true");
        } finally {
          await browser.close();
        }
      });
    },
  );
}
