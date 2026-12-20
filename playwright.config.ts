import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec.ts/,
  timeout: 140000,
  workers: 1,
  use: {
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
