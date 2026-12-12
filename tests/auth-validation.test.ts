import assert from "node:assert/strict";
import test from "node:test";
import { canInviteStaff } from "../lib/supabase/admin-access";
import { parseInvitation } from "../lib/supabase/auth-input";
import { safePostAuthRedirect, staffHomePath } from "../lib/supabase/safe-redirect";

test("post-auth redirects are limited to canonical allowlisted same-origin paths", () => {
  const origin = "https://dynamicsolvents.co.za";
  assert.equal(safePostAuthRedirect("/operations?view=queue", origin), "/operations");
  assert.equal(safePostAuthRedirect("/login/reset", origin), "/login/reset");

  for (const value of [
    "https://attacker.example/operations",
    "//attacker.example/operations",
    "/\\attacker.example/operations",
    "/unknown",
    "/operations/../unknown",
  ]) {
    assert.equal(safePostAuthRedirect(value, origin), "/operations");
  }
});

test("the new staff workspace is reachable after sign-in and becomes home when switched on", () => {
  const origin = "https://dynamicsolvents.co.za";
  for (const path of ["/staff/today", "/staff/jobs", "/staff/dispatch", "/staff/director"])
    assert.equal(safePostAuthRedirect(path, origin), path);
  assert.equal(safePostAuthRedirect("/staff/unknown", origin), "/operations");
  assert.equal(staffHomePath({}), "/operations");
  assert.equal(staffHomePath({ STAFF_WORKSPACE_ENABLED: "1" }), "/staff/today");
});

test("staff invitation authorization requires an allowed administrator role and AAL2", () => {
  assert.equal(canInviteStaff("admin", "aal2"), true);
  assert.equal(canInviteStaff("director", "aal2"), false);
  assert.equal(canInviteStaff("admin", "aal1"), false);
  assert.equal(canInviteStaff("staff", "aal2"), false);
  assert.equal(canInviteStaff("driver", "aal2"), false);
});

test("invitation input is normalised and constrained to staff roles", () => {
  assert.deepEqual(parseInvitation({ email: " Admin@Example.COM ", role: "admin" }), {
    email: "admin@example.com",
    role: "admin",
  });
  assert.deepEqual(parseInvitation({ email: "staff@example.com", role: "staff" }), {
    email: "staff@example.com",
    role: "staff",
  });
});

test("invitation input rejects invalid email and roles", () => {
  assert.equal(parseInvitation({ email: "not-an-email", role: "staff" }), null);
  assert.equal(parseInvitation({ email: "admin@example.com", role: "administrator" }), null);
  assert.equal(parseInvitation({ email: "a@b.com", role: "staff", extra: true }), null);
});

test("workspace proxy fails closed and preserves ordinary handlers when explicitly open", async (t) => {
  const { NextRequest } = await import("next/server");
  const { config, proxy } = await import("../proxy");
  const site = "https://preview.example.test";
  const pages = [
    "/login", "/login/reset", "/staff-login", "/operations", "/operations/people",
    "/portal", "/portal/invitation", "/client", "/client/jobs/fixture", "/staff", "/staff/today",
    "/auth/callback", "/auth/confirm",
  ];
  const apis = [
    "/api/operations", "/api/operations/jobs", "/api/client", "/api/client/jobs/fixture",
    "/api/staff", "/api/staff/invitations",
  ];
  const makeRequest = (path: string, method = "GET") => new NextRequest(site + path, { method });
  t.mock.method(globalThis, "fetch", () => {
    throw new Error("Workspace proxy test must not reach a network");
  });

  const saved = { switch: process.env.WORKSPACE_ACCESS_ENABLED, url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    for (const setting of [undefined, "0", "true"]) {
      if (setting === undefined) delete process.env.WORKSPACE_ACCESS_ENABLED;
      else process.env.WORKSPACE_ACCESS_ENABLED = setting;

      for (const path of pages) {
        const response = await proxy(makeRequest(path + "?example=discard"));
        assert.equal(response.status, 303, path);
        assert.equal(response.headers.get("location"), site + "/workspace-closed", path);
        assert.equal(response.headers.get("cache-control"), "private, no-store", path);
        assert.equal(response.headers.get("referrer-policy"), "no-referrer", path);
      }
      const callback = await proxy(makeRequest("/auth/confirm", "POST"));
      assert.equal(callback.status, 303);

      for (const path of apis) {
        for (const method of ["GET", "POST"]) {
          const response = await proxy(makeRequest(path, method));
          assert.equal(response.status, 503, path);
          assert.equal(response.headers.get("cache-control"), "private, no-store", path);
          assert.match(await response.text(), /temporarily unavailable/);
        }
      }
      // The independent token-based driver flow can still load.
      assert.equal((await proxy(makeRequest("/driver/task"))).headers.get("x-middleware-next"), "1");
    }

    process.env.WORKSPACE_ACCESS_ENABLED = "1";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example.test";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "local-test-placeholder";

    for (const path of [...pages, ...apis, "/driver/task"]) {
      const response = await proxy(makeRequest(path));
      assert.equal(response.headers.get("x-middleware-next"), "1", path);
      assert.equal(response.headers.get("location"), null, path);
    }
  } finally {
    for (const [key, value] of Object.entries({
      WORKSPACE_ACCESS_ENABLED: saved.switch,
      NEXT_PUBLIC_SUPABASE_URL: saved.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: saved.key,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.ok(config.matcher.includes("/staff/:path*"));
  assert.ok(config.matcher.includes("/driver/:path*"));
  for (const path of ["/", "/contact", "/request-a-quote", "/api/enquiries", "/api/careers/applications", "/workspace-closed"]) {
    assert.ok(!config.matcher.some((matcher) => path === matcher ||
      (matcher.endsWith("/:path*") && (path === matcher.slice(0, -7) || path.startsWith(matcher.slice(0, -6))))), path);
  }
});

test("careers closure takes precedence over an existing administrator session", async (t) => {
  const { NextRequest } = await import("next/server");
  const { config, proxy } = await import("../proxy");
  assert.ok(config.matcher.includes("/api/careers/admin/:path*"));
  assert.ok(config.matcher.includes("/api/careers/vacancies/:path*"));
  t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected network request"); });
  const previous = process.env.WORKSPACE_ACCESS_ENABLED;
  const vacancies = "/api/careers/vacancies";
  const admin = "/api/careers/admin";
  const guarded = [
    [admin, "GET"], [admin, "PATCH"], [admin + "/cv/" + crypto.randomUUID(), "GET"],
    ...["POST", "PUT", "PATCH", "DELETE"].map(method => [vacancies, method]),
  ];
  const site = "https://preview.example.test";
  const request = (path: string, method: string) => new NextRequest(site + path, {
    method, headers: { origin: site, cookie: "session=synthetic-admin-aal2" },
  });
  try {
    for (const setting of [undefined, "0", "1"]) {
      if (setting === undefined) delete process.env.WORKSPACE_ACCESS_ENABLED;
      else process.env.WORKSPACE_ACCESS_ENABLED = setting;
      for (const [path, method] of guarded) {
        const response = await proxy(request(path, method));
        if (setting === "1") {
          assert.equal(response.headers.get("x-middleware-next"), "1", path);
        } else {
          assert.equal(response.status, 503, path);
          assert.equal(response.headers.get("cache-control"), "private, no-store");
          assert.equal(response.headers.get("x-middleware-next"), null);
        }
      }
      for (const method of ["GET", "HEAD"]) {
        const response = await proxy(new NextRequest(site + vacancies, { method }));
        assert.equal(response.headers.get("x-middleware-next"), "1");
      }
    }
  } finally {
    if (previous === undefined) delete process.env.WORKSPACE_ACCESS_ENABLED;
    else process.env.WORKSPACE_ACCESS_ENABLED = previous;
  }
});
