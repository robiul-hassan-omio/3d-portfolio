import { spawnSync } from "node:child_process";
import fs from "node:fs";
const tag = process.argv[2] || "final";
process.env.PASS = tag;
process.env.NEXT_TELEMETRY_DISABLED = "1";
const run = (cmd, ...args) => {
  console.log("Checking", cmd);
  const r = spawnSync(process.execPath, [cmd, ...args], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status || 1);
};
run("node_modules/eslint/bin/eslint.js", "app", "components", "lib", "tests");
run("node_modules/typescript/bin/tsc", "--noEmit");
run("node_modules/vitest/vitest.mjs", "run", "tests/unit.test.ts");
run("scripts/db-test.mjs");
run("node_modules/next/dist/bin/next", "build", "--webpack");
run("node_modules/@playwright/test/cli.js", "test");
fs.appendFileSync(
  "docs/PROGRESS.md",
  "\n" +
    tag +
    " · lint, strict typecheck, unit, SQL fixture, production build and Chrome checks passed. See docs/evidence/" +
    tag +
    ".json and screenshot.\n",
);
