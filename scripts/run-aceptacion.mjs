import { spawnSync } from "node:child_process";
import path from "node:path";

const cwd = process.cwd();
const cucumberBin = path.join(cwd, "node_modules", "@cucumber", "cucumber", "bin", "cucumber.js");
const args = ["--import=tsx", cucumberBin, ...process.argv.slice(2)];

const res = spawnSync(process.execPath, args, {
  cwd,
  stdio: "inherit"
});

process.exit(res.status ?? 1);
