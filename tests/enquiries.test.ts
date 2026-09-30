import assert from "node:assert/strict";
import test from "node:test";

import { fingerprintEnquiry } from "../lib/enquiries/fingerprint";
import { readLimitedJson } from "../lib/enquiries/read-limited-json";
import { parseEnquiry, tooManyRequests } from "../lib/enquiries/validation";

const contact = {
  kind: "contact",
  idempotencyKey: "588d2c3d-584a-4fca-b5fd-1b91efce2110",
  name: " Ada Lovelace ",
  email: "ADA@example.com",
  company: "Analytical Engines",
  enquiryType: "General enquiry",
  message: "Please contact me about regional freight services.",
  consent: true,
  website: "",
};

test("parses and normalises a valid contact enquiry", () => {
  const result = parseEnquiry(contact);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.name, "Ada Lovelace");
    assert.equal(result.value.email, "ada@example.com");
    assert.equal(result.value.kind, "contact");
  }
});

test("rejects malformed input without echoing private values", () => {
  const result = parseEnquiry({ ...contact, email: "not-email", message: "x" });
  assert.deepEqual(result, {
    ok: false,
    fieldErrors: {
      email: "Enter a valid email address.",
      message: "Enter at least 10 characters.",
    },
  });
});

test("requires enquiry consent on the server", () => {
  const result = parseEnquiry({ ...contact, consent: false });
  assert.deepEqual(result, { ok: false, fieldErrors: { consent: "Please agree before sending your enquiry." } });
  assert.equal(parseEnquiry({ ...contact, consent: "on" }).ok, true);
});

test("returns safe field errors for malformed payloads and missing quote details", () => {
  assert.deepEqual(parseEnquiry(null), {
    ok: false,
    fieldErrors: { form: "Please refresh the page and try again." },
  });

  const quote = parseEnquiry({ ...contact, kind: "quote", company: "", phone: "" });
  assert.deepEqual(quote, {
    ok: false,
    fieldErrors: {
      company: "Enter your company name.",
      phone: "Enter your phone number.",
      serviceType: "Choose a service type.",
      cargo: "Enter a cargo description.",
      collection: "Enter a collection address.",
      delivery: "Enter a delivery address.",
      date: "Choose a preferred collection date.",
    },
  });
});

test("silently accepts honeypot submissions for bot resistance", () => {
  const result = parseEnquiry({ ...contact, website: "https://spam.example" });
  assert.deepEqual(result, { ok: false, bot: true });
});

test("requires quote-specific cargo and route fields", () => {
  const result = parseEnquiry({ ...contact, kind: "quote" });
  assert.equal(result.ok, false);
});

test("rate-limit helper enforces the configured rolling window", () => {
  const now = new Date("2026-09-11T10:00:00Z");
  assert.equal(tooManyRequests([], now), false);
  assert.equal(tooManyRequests(Array.from({ length: 5 }, () => new Date("2026-09-11T09:55:00Z")), now), true);
  assert.equal(tooManyRequests(Array.from({ length: 5 }, () => new Date("2026-09-11T08:00:00Z")), now), false);
});

test("enquiry fingerprints are deterministic and change when submitted content changes", async () => {
  const parsed = parseEnquiry(contact);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const secret = "test-only-enquiry-fingerprint-secret";
  const fingerprint = await fingerprintEnquiry(parsed.value, secret);
  const reorderedFingerprint = await fingerprintEnquiry({
    ...parsed.value,
    details: {},
  }, secret);
  const editedFingerprint = await fingerprintEnquiry({
    ...parsed.value,
    message: "A changed enquiry must not reuse the original idempotency key.",
  }, secret);

  assert.match(fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(reorderedFingerprint, fingerprint);
  assert.notEqual(editedFingerprint, fingerprint);
});

test("bounded JSON reader parses valid requests without Content-Length", async () => {
  const request = new Request("https://example.test/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Ada" }),
  });
  assert.deepEqual(await readLimitedJson(request, 1024), { ok: true, value: { name: "Ada" } });
});

test("bounded JSON reader rejects oversized streamed bodies and malformed JSON", async () => {
  const oversized = new Request("https://example.test/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "x".repeat(2048) }),
  });
  const malformed = new Request("https://example.test/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid",
  });

  assert.deepEqual(await readLimitedJson(oversized, 1024), { ok: false, reason: "too_large" });
  assert.deepEqual(await readLimitedJson(malformed, 1024), { ok: false, reason: "invalid_json" });
});
