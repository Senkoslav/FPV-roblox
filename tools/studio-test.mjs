import { copyFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const editor = process.env.ROBLOX_STUDIO ?? "/Applications/RobloxStudio.app/Contents/MacOS/RobloxStudio";
if (!existsSync(editor)) throw new Error("Provide the editor path in ROBLOX_STUDIO.");
const place = resolve("build/Integration-" + process.pid + ".rbxlx");
const multi = process.argv.includes("--multiplayer");
const team = process.argv.includes("--team");
if (team && multi) throw new Error("Choose one Studio test at a time.");
if (process.platform === "darwin") {
  if (multi && process.env.LOST_SIGNAL_ALLOW_MULTI !== "1") {
    console.error("Skipped. Multiplayer starts multiple Studio processes. Use npm test for local checks.");
    process.exit(1);
  }
  const check = spawnSync("/usr/bin/pgrep", ["-x", "RobloxStudio"]);
  if (check.status !== 1) {
    console.error("Cannot confirm Studio is closed. Refusing to start another instance.");
    process.exit(1);
  }
}
if (process.argv.includes("--build")) {
  const build = spawnSync(process.execPath, [process.env.npm_execpath, "run", "build"], { stdio: "inherit" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}
const log = resolve(multi ? "build/Multiplayer.log" : team ? "build/Teamplay.log" : "build/StudioTest.log");
rmSync(log, {force:true});
copyFileSync("build/LostSignal.rbxlx", place);
const args = [
  "--task", "RunScript", "--localPlaceFile", place, "--runScriptFile", resolve(multi ? "tests/multiplayer.luau" : team ? "tests/teamplay.luau" : "tests/studio.luau"),
  "--outputFile", log, "--quitAfterExecution"
];
if (process.platform === "darwin") args.unshift("--background");
const child = spawnSync(editor, args, { stdio: "ignore", timeout: multi ? 150000 : 90000 });
if (child.error) throw child.error;
rmSync(place, {force:true});
const result = existsSync(log) ? readFileSync(log, "utf8") : "";
console.log(result.split(/\r?\n/).filter(line => line.startsWith("PASS:")).join("\n"));
if (!/^LOST_SIGNAL_STUDIO_OK\r?$/m.test(result)) throw new Error("Studio did not complete the integration test.");
