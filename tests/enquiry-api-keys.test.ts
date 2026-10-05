import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../app/api/enquiries/route";

const contact = {
  kind: "contact",
  idempotencyKey: "588d2c3d-584a-4fca-b5fd-1b91efce2110",
  name: "Test Customer",
  email: "customer@example.test",
  company: "Test Company",
  enquiryType: "General enquiry",
  message: "Please contact me about regional freight services.",
  consent: true,
  website: "",
};

async function submitWithKey(key: string, checkHeaders: (headers: Headers) => void, upstreamStatus = 200) {
  const configuration = {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: key,
    ENQUIRY_HASH_SECRET: "test-only-enquiry-hash-secret",
    ENQUIRY_ORGANIZATION_ID: "b7a62539-dec9-4a92-baa9-4240286b599f",
  };
  const previous = Object.fromEntries(Object.keys(configuration).map(name => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  let requests = 0;
  try {
    Object.assign(process.env, configuration);
    globalThis.fetch = async (input, init) => {
      requests++;
      assert.equal(String(input), "https://example.supabase.co/rest/v1/rpc/submit_public_enquiry");
      const headers = new Headers(init?.headers);
      checkHeaders(headers);
      const body = JSON.parse(String(init?.body));
      assert.equal(body.p_enquiry.idempotencyKey, contact.idempotencyKey);
      assert.match(body.p_payload_fingerprint, /^[a-f0-9]{64}$/);
      return Response.json(upstreamStatus === 200
        ? { enquiry_id: "00000000-0000-4000-8000-000000000001" }
        : { message: "Invalid API key" }, { status: upstreamStatus });
    };
    const response = await POST(new Request("https://example.test/api/enquiries", {
      method: "POST",
      headers: { origin: "https://example.test", "content-type": "application/json" },
      body: JSON.stringify(contact),
    }));
    assert.equal(requests, 1);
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
  const response = await submitWithKey("sb_secret_test_only_not_real", headers => {
    assert.equal(headers.get("apikey"), "sb_secret_test_only_not_real");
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
  const response = await submitWithKey("sb_secret_test_only_not_real", headers => {
    assert.equal(headers.get("apikey"), "sb_secret_test_only_not_real");
  }, 401);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { ok: false, code: "DEPENDENCY_ERROR" });
});
