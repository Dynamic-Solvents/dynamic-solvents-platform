import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { resolve, relative, extname, basename } from "node:path";

const server = resolve("dist/server");
const config = JSON.parse(await readFile(resolve(server, "wrangler.json"), "utf8"));
assert.equal(config.name, "dynamic-solvents-public", "Build with npm run build:cloudflare first.");
assert.ok(config.compatibility_flags.includes("nodejs_compat"));
assert.equal(config.assets?.binding, "ASSETS");
assert.equal(config.no_bundle, true);
assert.equal(config.workers_dev, true);
assert.equal(config.preview_urls, true);
assert.equal(config.keep_vars, true);
assert.equal(config.observability?.enabled, true);
assert.ok(!config.account_id);
const limiter = JSON.parse(await readFile("wrangler.career-limit.jsonc", "utf8"));
assert.equal(limiter.name, "dynamic-solvents-career-limit");
assert.equal(limiter.main, "./worker/career-limit.ts");
assert.equal(limiter.workers_dev, false);
assert.equal(limiter.preview_urls, false);
assert.deepEqual(limiter.routes, []);
assert.equal(limiter.route, undefined);
assert.deepEqual(limiter.triggers?.crons ?? [], []);
assert.deepEqual(limiter.migrations, [{ tag: "v1", new_sqlite_classes: ["CareerLimit"] }]);
assert.deepEqual(config.migrations ?? [], [], "Keep class registration off the public Worker");
assert.deepEqual(config.durable_objects?.bindings, [
  { name: "CAREER_LIMIT", class_name: "CareerLimit", script_name: limiter.name },
]);
assert.deepEqual(config.triggers?.crons ?? [], []);
assert.equal((await stat(resolve(server, config.main))).isFile(), true);
assert.equal(config.d1_databases?.length ?? 0, 0, "The database remains in Supabase.");
assert.equal(config.r2_buckets?.length ?? 0, 0, "Private storage remains in Supabase.");
assert.ok(Object.keys(config.vars ?? {}).length === 1 && config.vars.NEXT_PUBLIC_SITE_URL === "https://dynamicsolvents.co.za",
  "Only the canonical site URL may be configured in source.");
assert.deepEqual((config.routes ?? []).map(route => ({ pattern: route.pattern, custom_domain: route.custom_domain })), [
  { pattern: "dynamicsolvents.co.za", custom_domain: true },
  { pattern: "www.dynamicsolvents.co.za", custom_domain: true },
]);

const client = resolve(server, config.assets.directory);
assert.equal(client, resolve("dist/client"));
let checkedFiles = 0;
async function inspect(directory, isClient) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    assert.ok(!entry.isSymbolicLink(), "Unexpected symlink in bundle");
    if (entry.isDirectory()) {
      assert.ok(!isClient || !["supabase", "docs", ".openai", ".git"].includes(entry.name), `Private directory in assets: ${relative(client, path)}`);
      await inspect(path, isClient);
      continue;
    }
    assert.ok(!/^(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?)$/.test(basename(path)), `Local environment file in bundle: ${basename(path)}`);
    assert.ok(!isClient || ![".sql", ".pem", ".toml", ".map", ".ts", ".tsx", ".md"].includes(extname(path)), `Private source in assets: ${relative(client, path)}`);
    if ([".js", ".mjs", ".json", ".map", ".txt", ".html"].includes(extname(path))) {
      const text = await readFile(path, "utf8");
      assert.ok(!/\bre_[A-Za-z0-9]{24,}\b|\bsb_secret_[A-Za-z0-9_-]{24,}\b|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/.test(text), `Credential material in bundle: ${basename(path)}`);
      for (const candidate of text.matchAll(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g)) {
        let claims;
        try { claims = JSON.parse(Buffer.from(candidate[0].split(".")[1], "base64url").toString()); }
        catch { continue; }
        assert.notEqual(claims.role, "service_role", `Privileged JWT embedded in bundle: ${basename(path)}`);
      }
    }
    checkedFiles++;
  }
}
await inspect(server, false);
await inspect(client, true);
console.log(JSON.stringify({ result: "passed", worker: config.name, assetsBinding: config.assets.binding, checkedFiles, customDomains: (config.routes ?? []).map(route => route.pattern) }));
