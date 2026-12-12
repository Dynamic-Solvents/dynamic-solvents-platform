// Run after build:cloudflare with an October-compatible Miniflare runtime.
// No remote bindings. Every outgoing fetch terminates at this synthetic sink.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { convertV4MiniflareOptions, Miniflare, Response as LocalResponse } from "miniflare";

const root = resolve("dist/server");
const config = JSON.parse(readFileSync(resolve(root, "wrangler.json"), "utf8"));
const limiter = JSON.parse(readFileSync("wrangler.career-limit.jsonc", "utf8"));
const [binding] = config.durable_objects.bindings;
assert.equal(binding.script_name, limiter.name);
assert.equal(binding.class_name, limiter.migrations[0].new_sqlite_classes[0]);
const compiled = await build({ entryPoints: [limiter.main], bundle: true, write: false, format: "esm" });
const files = ["index.js", ...readdirSync(root, { recursive: true }).filter(p => p.endsWith(".js") && p !== "index.js")];
const id = "00000000-0000-4000-8000-000000000001";
const calls = [];
const hashes = [];
const runtime = new Miniflare(convertV4MiniflareOptions({ workers: [{
  name: "fixture",
  modulesRoot: root,
  modules: files.map(path => ({ type: "ESModule", path: resolve(root, path) })),
  compatibilityDate: "2026-10-01",
  compatibilityFlags: ["nodejs_compat"],
  bindings: {
    TURNSTILE_SECRET_KEY: "fixture-only", TURNSTILE_SITE_KEY: "widget-fixture", ENQUIRY_HASH_SECRET: "test-only",
    NEXT_PUBLIC_SUPABASE_URL: "https://fixture.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-only",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "placeholder", ENQUIRY_ORGANIZATION_ID: id,
  },
  durableObjects: {
    [binding.name]: { className: binding.class_name, scriptName: binding.script_name, useSQLite: true },
  },
  outboundService: async request => {
    const url = new URL(request.url);
    if (url.href === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      const body = await request.formData();
      const token = body.get("response");
      return LocalResponse.json({
        success: body.get("secret") === "fixture-only" && token !== "failed",
        action: token.split("-")[0], hostname: "127.0.0.1",
      });
    }
    assert.equal(url.origin, "https://fixture.invalid");
    if (url.pathname === "/rest/v1/published_career_vacancies") {
      calls.push("read");
      return LocalResponse.json([{ id }]);
    }
    if (url.pathname.startsWith("/storage/v1/object/career-cvs/")) {
      calls.push("upload");
      return LocalResponse.json({ Key: "synthetic" });
    }
    if (url.pathname === "/rest/v1/rpc/submit_career_application") {
      calls.push("apply");
      return LocalResponse.json(id);
    }
    assert.equal(url.pathname, "/rest/v1/rpc/submit_public_enquiry");
    const payload = await request.json();
    assert.equal(payload.p_organization_id, id);
    assert.match(payload.p_ip_hash, /^[a-f0-9]{64}$/);
    hashes.push(payload.p_ip_hash);
    calls.push("enquiry");
    return LocalResponse.json(hashes.length > 5 ? { rate_limited: true } : { enquiry_id: id });
  },
}, {
  name: limiter.name,
  compatibilityDate: limiter.compatibility_date,
  modules: [{ type: "ESModule", path: "limiter.js", contents: compiled.outputFiles[0].text }],
  durableObjects: { LOCAL: { className: binding.class_name, useSQLite: true } },
  outboundService: () => { throw new Error("Private limiter attempted an outbound request"); },
}] }));

try {
  const site = (await runtime.ready).origin;
  const submit = async (kind, index, token) => {
    const fields = { name: "Test Applicant", email: "sample@example.test", phone: "0000000000" };
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    form.set("vacancyId", id);
    form.set("consent", "on");
    if (token) form.set("cf-turnstile-response", token);
    form.set("cv", new Blob(["%PDF-1.7\n"], { type: "application/pdf" }), "cv.pdf");
    const careers = kind === "careers";
    const path = careers ? "/api/careers/applications" : "/api/enquiries";
    const body = careers ? form : JSON.stringify({
      ...fields, kind, idempotencyKey: crypto.randomUUID(), consent: true, message: "Synthetic enquiry",
      company: "Test Co", serviceType: "Bulk", cargo: "Test", collection: "Test depot", delivery: "Test yard", date: "2030-01-01",
      "cf-turnstile-response": token,
    });
    const request = new Request(site + path, { method: "POST", body });
    const result = await runtime.dispatchFetch(request.url, {
      method: "POST", body: new Uint8Array(await request.arrayBuffer()),
      headers: {
        origin: site, "content-type": careers ? request.headers.get("content-type") : "application/json",
        "cf-connecting-ip": "192.0.2.3", "x-forwarded-for": "198.51.100." + index,
      },
    });
    return result.status;
  };
  for (const kind of ["careers", "contact", "quote"]) {
    assert.equal(await submit(kind, 1), 403);
    assert.equal(await submit(kind, 2, "failed"), 403);
  }
  assert.equal(calls.length, 0);
  const results = await Promise.all(Array.from({ length: 6 }, (_, i) => submit("careers", i, "careers-" + i)));
  assert.deepEqual(results.sort(), [201, 201, 201, 201, 201, 429]);
  for (const action of ["read", "upload", "apply"]) assert.equal(calls.filter(c => c === action).length, 5);
  for (let i = 1; i <= 6; i++) {
    const kind = i % 2 ? "contact" : "quote";
    assert.equal(await submit(kind, i, kind + "-" + i), i === 6 ? 429 : 201);
  }
  assert.equal(new Set(hashes).size, 1);
  console.log("Synthetic Worker checks passed for Contact, Quote and Careers.");
} finally {
  await runtime.dispose();
}
