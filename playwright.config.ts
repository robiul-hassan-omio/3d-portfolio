import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec.ts/,
  timeout: process.env.CI ? 420000 : 140000,
  expect: { timeout: process.env.CI ? 30000 : 5000 },
  reporter: process.env.CI ? [["line"], ["github"]] : "list",
  workers: 1,
  use: {
    launchOptions: process.env.CI
      ? { args: ["--use-angle=swiftshader", "--enable-webgl"] }
      : undefined,
    screenshot: "only-on-failure",
    actionTimeout: process.env.CI ? 90000 : 30000,
    baseURL: "http://127.0.0.1:3889",
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1360, height: 820 },
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3889",
    url: "http://127.0.0.1:3889",
    timeout: 60000,
  },
});
