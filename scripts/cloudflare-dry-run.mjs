// A local rehearsal cannot verify version URL availability or the remote bindings.
// Do not forward extra flags or imply that a version was published.
import { execFileSync } from "node:child_process";

const [action, ...extra] = process.argv.slice(2);
if (!["deploy", "upload"].includes(action) || extra.length !== 1 || extra[0] !== "--dry-run") {
  throw new Error("Release blocked. For local checks only, pass -- --dry-run.");
}
console.log("Dry run only. No Worker version or deployment will be created.");
execFileSync(process.execPath, [
  "node_modules/wrangler/bin/wrangler.js",
  ...(action === "upload" ? ["versions", "upload"] : ["deploy"]),
  "--config", "dist/server/wrangler.json", "--keep-vars", "--dry-run",
], { stdio: "inherit" });
