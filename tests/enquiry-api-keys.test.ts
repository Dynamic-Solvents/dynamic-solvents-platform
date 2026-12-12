import assert from "node:assert/strict";
import test from "node:test";
import { CareerLimit } from "../worker/career-limit";
import { trustedAddress, verifySubmission } from "../lib/public-form-guard";
import { hmacSha256Hex } from "../lib/enquiries/fingerprint";
import { POST } from "../app/api/enquiries/route";

const contact = {
  kind: "contact",
  idempotencyKey: crypto.randomUUID(),
  name: "Test Customer",
  email: "customer@example.test",
  company: "Test Company",
  enquiryType: "General enquiry",
  message: "Please contact me about regional freight services.",
  consent: true,
  website: "",
};

async function submitWithKey(key: string, checkHeaders: (headers: Headers) => void, upstreamStatus = 200, inputData = contact, organizationId?: string, token = "synthetic", passed = true) {
  const configuration = {
    PUBLIC_FORM_INGRESS: "cloudflare",
    TURNSTILE_SECRET_KEY: "fixture-only",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
    SUPABASE_SERVICE_ROLE_KEY: key,
    ENQUIRY_HASH_SECRET: "test-only-enquiry-hash-secret",
  };
  const previous = Object.fromEntries([...Object.keys(configuration), "ENQUIRY_ORGANIZATION_ID"].map(name => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  let requests = 0;
  try {
    Object.assign(process.env, configuration);
    if (organizationId === undefined) delete process.env.ENQUIRY_ORGANIZATION_ID;
    else process.env.ENQUIRY_ORGANIZATION_ID = organizationId;
    globalThis.fetch = async (input, init) => {
      if (String(input) === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
        assert.equal((init?.body as URLSearchParams).get("response"), token);
        return Response.json({ success: passed, hostname: "example.test", action: inputData.kind });
      }
      requests++;
      assert.equal(String(input), "https://example.invalid/rest/v1/rpc/submit_public_enquiry");
      const headers = new Headers(init?.headers);
      checkHeaders(headers);
      const body = JSON.parse(String(init?.body));
      assert.equal(body.p_enquiry.idempotencyKey, inputData.idempotencyKey);
      assert.equal(body.p_enquiry.kind, inputData.kind);
      assert.equal(body.p_organization_id, organizationId);
      assert.equal(body.p_ip_hash, await hmacSha256Hex(configuration.ENQUIRY_HASH_SECRET, "192.0.2.1"));
      assert.ok(!("cf-turnstile-response" in body.p_enquiry));
      assert.match(body.p_payload_fingerprint, /^[a-f0-9]{64}$/);
      return Response.json(upstreamStatus === 200
        ? { enquiry_id: "00000000-0000-4000-8000-000000000001" }
        : { message: "Invalid API key" }, { status: upstreamStatus });
    };
    const response = await POST(new Request("https://example.test/api/enquiries", {
      method: "POST",
      headers: { "cf-connecting-ip": "192.0.2.1", "x-forwarded-for": "198.51.100.2", origin: "https://example.test", "content-type": "application/json" },
      body: JSON.stringify({ ...inputData, "cf-turnstile-response": token || undefined }),
    }));
    assert.equal(requests, !token || !passed || organizationId === "invalid" ? 0 : 1);
    return response;
  } finally {
    globalThis.fetch = originalFetch;
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

test("modern backend keys submit enquiries through apikey without treating the secret as a JWT", async () => {
  const response = await submitWithKey("sb_secret_fixture", headers => {
    assert.equal(headers.get("apikey"), "sb_secret_fixture");
    assert.equal(headers.get("authorization"), null);
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    ok: true, enquiryId: "00000000-0000-4000-8000-000000000001", status: "queued",
  });
});

test("legacy backend keys retain their existing enquiry authentication headers", async () => {
  const response = await submitWithKey("legacy-service-role-test-value", headers => {
    assert.equal(headers.get("apikey"), "legacy-service-role-test-value");
    assert.equal(headers.get("authorization"), "Bearer legacy-service-role-test-value");
  });
  assert.equal(response.status, 201);
});

test("a rejected modern backend key never produces a successful submission response", async () => {
  const response = await submitWithKey("sb_secret_fixture", headers => {
    assert.equal(headers.get("apikey"), "sb_secret_fixture");
  }, 401);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { ok: false, code: "DEPENDENCY_ERROR" });
});

test("a quote reaches the same synthetic RPC without a bearer header", async () => {
  const quote = { ...contact, kind: "quote", phone: "0000000000", serviceType: "Bulk",
    cargo: "Test cartons", collection: "Test depot", delivery: "Test yard", date: "2030-01-02" };
  const response = await submitWithKey("sb_secret_fixture", headers => {
    assert.equal(headers.get("apikey"), "sb_secret_fixture");
    assert.equal(headers.get("authorization"), null);
  }, 200, quote);
  assert.equal(response.status, 201);
});

test("October uses only the configured organization for routing", async () => {
  const submitted = { ...contact, organizationId: "ignored" };
  const response = await submitWithKey("sb_secret_fixture", headers => {
    assert.equal(headers.has("authorization"), false);
  }, 200, submitted, crypto.randomUUID());
  assert.equal(response.status, 201);
});

test("invalid tenant configuration stops before submission", async () => {
  const response = await submitWithKey("sb_secret_fixture", () => assert.fail(), 200, contact, "invalid");
  assert.equal(response.status, 503);
});

test("missing and failed verification cannot reach the submission RPC", async () => {
  for (const token of ["", "rejected"]) {
    const response = await submitWithKey("fixture", () => assert.fail(), 200, contact, undefined, token, false);
    assert.equal(response.status, 403);
  }
});

test("only a configured non-Worker proxy may supply a single forwarded address", () => {
  const prior = process.env.PUBLIC_FORM_INGRESS;
  const headers = new Headers({ "x-forwarded-for": "192.0.2.3" });
  try {
    delete process.env.PUBLIC_FORM_INGRESS;
    assert.equal(trustedAddress(headers, false), null);
    process.env.PUBLIC_FORM_INGRESS = "trusted-proxy";
    assert.equal(trustedAddress(headers, true), null);
    assert.equal(trustedAddress(headers, false), "192.0.2.3");
    headers.set("x-forwarded-for", "192.0.2.3, 192.0.2.4");
    assert.equal(trustedAddress(headers, false), null);
    headers.set("cf-connecting-ip", "2001:db8:0:0:0:0:0:1");
    assert.equal(trustedAddress(headers, true), "2001:db8::1");
  } finally {
    if (prior === undefined) delete process.env.PUBLIC_FORM_INGRESS;
    else process.env.PUBLIC_FORM_INGRESS = prior;
  }
});

test("Careers checks the action, hostname and token and uses a stable five-per-hour key", async t => {
  const env = { TURNSTILE_SECRET_KEY: "test-only", ENQUIRY_HASH_SECRET: "synthetic", PUBLIC_FORM_INGRESS: "cloudflare" };
  const prior = Object.keys(env).map(key => [key, process.env[key]] as const);
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of prior) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    calls++;
    const token = (init.body as URLSearchParams).get("response");
    return Response.json({ success: token !== "failed", hostname: token === "wrong-host" ? "other.test" : "example.test",
      action: token === "wrong-form" ? "contact" : "careers" });
  });
  const request = (i: number) => new Request("https://example.test/api/careers/applications", {
    headers: { "cf-connecting-ip": "192.0.2.1", "x-forwarded-for": "198.51.100." + i },
  });
  assert.equal(await verifySubmission(request(1), null, "careers"), null);
  assert.equal(calls, 0);
  for (const bad of ["failed", "wrong-host", "wrong-form"]) {
    assert.equal(await verifySubmission(request(1), bad, "careers"), null);
  }
  let now = 100;
  t.mock.method(Date, "now", () => now);
  const values = new Map<string, number[]>();
  const tx = { get: values.get.bind(values), put: values.set.bind(values), setAlarm() {} };
  const limiter = new CareerLimit({ storage: { transaction: (run: (arg: typeof tx) => unknown) => run(tx) } } as unknown as DurableObjectState);
  for (let i = 1; i <= 6; i++) {
    const key = await verifySubmission(request(i), "verified-" + i, "careers");
    assert.equal(key, await hmacSha256Hex(env.ENQUIRY_HASH_SECRET, "192.0.2.1"));
    assert.equal((await limiter.fetch()).status, i <= 5 ? 204 : 429);
  }
  now += 3_600_000;
  assert.equal((await limiter.fetch()).status, 204);
});
