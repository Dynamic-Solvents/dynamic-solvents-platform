import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/auth/confirm/route";

test("invite confirmation rejects missing or unrecognised token types without echoing tokens", async () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://workspace.example.test";
  try {
    for (const search of ["?type=invite", "?type=signup&token_hash=private-token", "?type=recovery&token_hash="]) {
      const response = await GET(new Request(`https://workspace.example.test/auth/confirm${search}`));
      assert.equal(response.status, 303);
      assert.equal(response.headers.get("location"), "https://workspace.example.test/login?error=invite");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.doesNotMatch(response.headers.get("location") ?? "", /private-token/);
    }
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test("opening an invitation link only shows a confirmation form", async () => {
  const response = await GET(new Request("https://workspace.example.test/auth/confirm?type=invite&token_hash=private-token"));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /method="post"/);
  assert.match(html, /name="token_hash" value="private-token"/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
});

test("confirmation rejects cross-origin and oversized form submissions before verification", async () => {
  const old = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://workspace.example.test";
  try {
    for (const [origin, body] of [
      ["https://unrelated.example.test", "type=invite&token_hash=private-token"],
      ["https://workspace.example.test", `type=invite&token_hash=${"x".repeat(5000)}`],
    ]) {
      const response = await POST(new Request("https://workspace.example.test/auth/confirm", {
        method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body,
      }));
      assert.equal(response.status, 303);
      assert.equal(response.headers.get("location"), "https://workspace.example.test/login?error=invite");
    }
  } finally {
    if (old === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = old;
  }
});
