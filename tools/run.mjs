import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const [name, ...args] = process.argv.slice(2);
const binary = resolve(".tools", name + (process.platform === "win32" ? ".exe" : ""));
const result = spawnSync(existsSync(binary) ? binary : name, args, { stdio: "inherit" });
if (result.error) {
  console.error(result.error.message, "\nInstall the build tools with npm run setup.");
}
process.exitCode = result.status ?? 1;
