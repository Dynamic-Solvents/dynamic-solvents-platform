import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = path.join(root, "dist");
const archive = path.resolve(root, process.argv[2] || "outputs/sites-release.tar");
const manifest = JSON.parse(readFileSync(path.join(dist, ".openai/hosting.json"), "utf8"));
if (!manifest.project_id || !existsSync(path.join(dist, "server/index.js"))) {
  throw new Error("Build the site before packaging it.");
}

function checkDirectory(directory) {
  for (const name of readdirSync(directory)) {
    if (name === ".wrangler" || name === ".DS_Store" || name.startsWith(".env")) continue;
    const item = path.join(directory, name);
    const stat = lstatSync(item);
    if (stat.isSymbolicLink()) throw new Error("Deployment output must not contain symlinks.");
    if (stat.isDirectory()) checkDirectory(item);
    else if (!stat.isFile()) throw new Error("Deployment output must contain ordinary files.");
  }
}
for (const directory of [".openai", "client", "server"]) checkDirectory(path.join(dist, directory));
mkdirSync(path.dirname(archive), { recursive: true });
execFileSync("tar", [
  "--exclude=.wrangler", "--exclude=.DS_Store", "--exclude=.env*",
  "--transform=s,^client,dist/client,", "--transform=s,^server,dist/server,",
  "-cf", archive, "-C", dist, ".openai", "client", "server",
]);
console.log(archive);
