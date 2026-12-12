import assert from "node:assert/strict";
import test from "node:test";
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

async function submitWithKey(key: string, checkHeaders: (headers: Headers) => void, upstreamStatus = 200, inputData = contact, organizationId?: string) {
  const configuration = {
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
      requests++;
      assert.equal(String(input), "https://example.invalid/rest/v1/rpc/submit_public_enquiry");
      const headers = new Headers(init?.headers);
      checkHeaders(headers);
      const body = JSON.parse(String(init?.body));
      assert.equal(body.p_enquiry.idempotencyKey, inputData.idempotencyKey);
      assert.equal(body.p_enquiry.kind, inputData.kind);
      assert.equal(body.p_organization_id, organizationId);
      assert.match(body.p_payload_fingerprint, /^[a-f0-9]{64}$/);
      return Response.json(upstreamStatus === 200
        ? { enquiry_id: "00000000-0000-4000-8000-000000000001" }
        : { message: "Invalid API key" }, { status: upstreamStatus });
    };
    const response = await POST(new Request("https://example.test/api/enquiries", {
      method: "POST",
      headers: { origin: "https://example.test", "content-type": "application/json" },
      body: JSON.stringify(inputData),
    }));
    assert.equal(requests, organizationId === "invalid" ? 0 : 1);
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
