import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/auth/config/route";

test("email-link handoff receives only runtime public Supabase configuration", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "public-test-key";
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      url: "https://example.supabase.co",
      publishableKey: "public-test-key",
    });

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    const unavailable = await GET();
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { error: "Authentication is temporarily unavailable." });
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});
