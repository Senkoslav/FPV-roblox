// Download only the pinned CLI releases into this checkout, without installing a Studio plugin.
import { mkdirSync, readFileSync, chmodSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const releases = [
  ["rojo-rbx/rojo", "7.8.0", {
    "darwin-arm64": "99beddeb342dfaa6f15651d8da4fc8c96e26662a7008be3773ffa4cacb4dfbc0",
    "darwin-x64": "03bc21514f77dbadc11507f736194214a846daca12297b9f74a9bcae63b24579",
    "linux-x64": "a49c4ea3e0ec04eef8c15a3549e2b601ba4f9225b161729b163f291690931681",
    "linux-arm64": "4c52f7c738b10c5f1cc7ed0fcb7add513f3f50cb929008b43ad9e30790e923c7",
    "win32-x64": "e0030779d582ab3f1c93eedbe2255ce018225e85c306405e750eccb37366da5a",
    "win32-arm64": "30a0bc6fac223be2e9899fd0131ca6413bfe95223b9e323da4b03d081d98e804"
  }],
  ["lune-org/lune", "0.11.2", {
    "darwin-arm64": "36f4fddf552d1f18d33dfde431085a57a849f4f76b400dcaeca4d81a95557593",
    "darwin-x64": "6cc504d9910ec77f0c5b06bfe3d0a3bbf0d68220115eb8a84418ec0d0f71988a",
    "linux-x64": "319d7ffaca3a0c18ce3bea918f05a9c4d92baec66b9dde4b497d528bdead6b7e",
    "linux-arm64": "54cddb21812ef229769036b63ddd69ab1fecdc66f72ee1559f5c7874bf2ec33a",
    "win32-x64": "6d57c0becb358e5865abc60a5b8c442f4a48e3882439c6e7c39f24216b623790",
    "win32-arm64": "bf152ed4070405864abc5a92f36655ef6a2d4d92e36f32151869ec55fdb4553e"
  }]
];
const platform = { darwin: "macos", linux: "linux", win32: "windows" }[process.platform];
const arch = { arm64: "aarch64", x64: "x86_64" }[process.arch];
if (!platform || !arch) throw new Error("Install Rojo and Lune on PATH for this platform.");
mkdirSync(".tools", { recursive: true });
for (const [repo, version, hashes] of releases) {
  const name = repo.split("/")[1];
  const file = name + "-" + version + "-" + platform + "-" + arch + ".zip";
  const url = "https://github.com/" + repo + "/releases/download/v" + version + "/" + file;
  const zip = ".tools/" + file;
  const exe = name + (platform === "windows" ? ".exe" : "");
  execFileSync("curl", ["-fsSL", "--retry", "2", "--max-time", "90", url, "-o", zip]);
  if (createHash("sha256").update(readFileSync(zip)).digest("hex") !== hashes[process.platform + "-" + process.arch]) {
    throw new Error("Checksum mismatch for " + file);
  }
  if (platform === "windows") execFileSync("tar", ["-xf", zip, "-C", ".tools", exe]);
  else execFileSync("unzip", ["-o", zip, exe, "-d", ".tools"]);
  rmSync(zip);
  chmodSync(".tools/" + exe, 0o755);
  execFileSync(".tools/" + exe, ["--version"], { stdio: "inherit" });
}
