import { spawnSync } from "node:child_process";
import path from "node:path";

const cwd = process.cwd();
const vitestBin = path.join(cwd, "node_modules", "vitest", "vitest.mjs");
const cucumberBin = path.join(cwd, "node_modules", "@cucumber", "cucumber", "bin", "cucumber.js");

const unit = spawnSync(process.execPath, [vitestBin, "run"], {
  cwd,
  stdio: "inherit"
});
if (unit.status !== 0) {
  process.exit(unit.status ?? 1);
}

const bdd = spawnSync(process.execPath, ["--import=tsx", cucumberBin, "--format", "summary"], {
  cwd,
  stdio: "inherit"
});
process.exit(bdd.status ?? 1);
