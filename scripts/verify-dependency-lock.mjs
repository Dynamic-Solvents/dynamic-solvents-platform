import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function verifyDependencyLock(lock) {
  if (lock?.lockfileVersion !== 3 || !lock.packages || !lock.packages[""]) {
    throw new Error("Expected an npm v3 lockfile with a root package.");
  }
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (!path) continue;
    if (!path.startsWith("node_modules/") || !entry || entry.link) {
      throw new Error(`Expected a locked, integrity-checked registry package: ${path}`);
    }
    // npm bundled dependencies are bytes inside their parent's verified
    // tarball, not separate downloads. Accept only explicitly listed bundles.
    if (entry.inBundle && !entry.integrity && !entry.resolved) {
      const split = path.lastIndexOf("/node_modules/");
      const parent = split < 0 ? null : lock.packages[path.slice(0, split)];
      const name = path.slice(split + "/node_modules/".length);
      if (parent && !parent.link && !parent.inBundle && parent.integrity && parent.resolved &&
          Array.isArray(parent.bundleDependencies) && parent.bundleDependencies.includes(name)) continue;
      throw new Error(`Unverified bundled dependency: ${path}`);
    }
    if (!entry.integrity || !entry.resolved) {
      throw new Error(`Expected a locked, integrity-checked registry package: ${path}`);
    }
    let url;
    try { url = new URL(entry.resolved); }
    catch { throw new Error(`Invalid registry URL for ${path}`); }
    if (url.origin !== "https://registry.npmjs.org" || url.username || url.password || url.search || url.hash) {
      throw new Error(`Unexpected package origin for ${path}`);
    }
    if (!/^sha(?:512|384|256|1)-[A-Za-z0-9+/]+={0,2}$/.test(entry.integrity)) {
      throw new Error(`Invalid package integrity metadata for ${path}`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyDependencyLock(JSON.parse(readFileSync(process.argv[2] ?? new URL("../package-lock.json", import.meta.url), "utf8")));
  console.log("Dependency lock policy passed.");
}
