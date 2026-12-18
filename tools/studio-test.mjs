import { copyFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const editor = process.env.ROBLOX_STUDIO ?? "/Applications/RobloxStudio.app/Contents/MacOS/RobloxStudio";
if (!existsSync(editor)) throw new Error("Provide the editor path in ROBLOX_STUDIO.");
const place = resolve("build/Integration-" + process.pid + ".rbxlx");
const multi = process.argv.includes("--multiplayer");
const log = resolve(multi ? "build/Multiplayer.log" : "build/StudioTest.log");
rmSync(log, {force:true});
copyFileSync("build/LostSignal.rbxlx", place);
const args = [
  "--task", "RunScript", "--localPlaceFile", place, "--runScriptFile", resolve(multi ? "tests/multiplayer.luau" : "tests/studio.luau"),
  "--outputFile", log, "--quitAfterExecution"
];
if (process.platform === "darwin") args.unshift("--background");
const child = spawnSync(editor, args, { stdio: "ignore", timeout: multi ? 150000 : 90000 });
if (child.error) throw child.error;
const result = existsSync(log) ? readFileSync(log, "utf8") : "";
console.log(result.split(/\r?\n/).filter(line => line.startsWith("PASS:")).join("\n"));
if (!/^LOST_SIGNAL_STUDIO_OK\r?$/m.test(result)) throw new Error("Studio did not complete the integration test.");
rmSync(place, {force:true});
