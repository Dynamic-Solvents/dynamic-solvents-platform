import assert from "node:assert/strict";
import { test } from "node:test";
import { authorized, BATCH_LIMIT, processNotifications, validateConfig, type WorkerClient } from "../supabase/functions/_shared/notification-worker";

const id = "11111111-1111-4111-8111-111111111111";
const token = "22222222-2222-4222-8222-222222222222";
const config = validateConfig({
  EMAIL_PROVIDER_API_KEY: "provider-test-key",
  EMAIL_FROM: "no-reply@dynamicsolvents.co.za",
  NEXT_PUBLIC_PORTAL_URL: "https://portal.example.test",
});

test("dedicated secret gate rejects absent, short, and invalid credentials", async () => {
  const secret = "x".repeat(48);
  assert.equal(await authorized(new Request("https://example.test", { method: "POST" }), secret), false);
  assert.equal(await authorized(new Request("https://example.test", { headers: { "x-worker-secret": "wrong" } }), secret), false);
  assert.equal(await authorized(new Request("https://example.test", { headers: { "x-worker-secret": secret } }), "short"), false);
  assert.equal(await authorized(new Request("https://example.test", { headers: { "x-worker-secret": secret } }), secret), true);
});

test("configuration fails closed before any claim", () => {
  assert.throws(() => validateConfig({ ...config, EMAIL_PROVIDER_API_KEY: "" }), /configuration/);
  assert.throws(() => validateConfig({ EMAIL_PROVIDER_API_KEY: "key", EMAIL_FROM: "alerts@example.com", NEXT_PUBLIC_PORTAL_URL: "https://portal.example.test" }), /configuration/);
  assert.throws(() => validateConfig({ EMAIL_PROVIDER_API_KEY: "key", EMAIL_FROM: "alerts@notify.dynamicsolvents.co.za", NEXT_PUBLIC_PORTAL_URL: "http://portal.example.test" }), /configuration/);
});

test("sender rollout accepts the approved address and legacy domain but rejects other senders", () => {
  const env = { EMAIL_PROVIDER_API_KEY: "key", NEXT_PUBLIC_PORTAL_URL: "https://portal.example.test" };
  for (const from of ["no-reply@dynamicsolvents.co.za", "notifications@notify.dynamicsolvents.co.za"]) {
    assert.equal(validateConfig({ ...env, EMAIL_FROM: from }).from, from);
  }
  for (const from of ["admin@dynamicsolvents.co.za", "no-reply@dynamicsolvents.co.za.evil.test", "bad sender@notify.dynamicsolvents.co.za", "no-reply@dynamicsolvents.co.za\r\nBcc: attacker@example.test"]) {
    assert.throws(() => validateConfig({ ...env, EMAIL_FROM: from }), /configuration/);
  }
});

function fakeClient(claims: Record<string, unknown[] | Error>) {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  let membership = { user_id: id, is_active: true, role: "administrator" };
  const client = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      const value = claims[name];
      if (value instanceof Error) return { data: null, error: value };
      if (name.startsWith("claim_")) return { data: value ?? [], error: null };
      if (name === "escalate_due_critical_alerts") return { data: 0, error: null };
      return { data: null, error: null };
    },
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: membership, error: null }) }) }) }) }),
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "staff@example.test" } }, error: null }) } },
  };
  return { client: client as unknown as WorkerClient, calls, deactivate: () => { membership = { ...membership, is_active: false }; } };
}

test("provider outage records failure, stable retry key, and queue isolation", async () => {
  const career = { id, lease_token: token, application_id: id, email: "applicant@example.test" };
  const { client, calls } = fakeClient({ claim_career_acknowledgements: [career], claim_operations_notifications: new Error("database unavailable") });
  const seen: string[] = [];
  const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
    seen.push(new Headers(options?.headers).get("Idempotency-Key") ?? "");
    throw new Error("provider unavailable with private payload");
  };
  const result = await processNotifications(client, fetcher as typeof fetch, config);
  assert.deepEqual(seen, [`career-ack-${id}`]);
  assert.equal(result.career.failed, 1);
  assert.equal(result.operations.claimFailed, true);
  assert.deepEqual(calls.find((call) => call.name === "finish_career_acknowledgement")?.args,
    { p_id: id, p_token: token, p_sent: false });
  assert.equal(calls.some((call) => call.name === "claim_enquiry_notifications"), true);
  assert.equal(calls.some((call) => call.name === "escalate_due_critical_alerts"), true);
  assert.equal(calls.find((call) => call.name === "claim_career_acknowledgements")?.args.p_limit, BATCH_LIMIT);
});

test("accepted provider response finishes the leased row and does not claim delivery", async () => {
  const ops = { id, lease_token: token, organization_id: id, recipient_membership_id: id, idempotency_key: `alert:${id}:escalation:0` };
  const { client, calls } = fakeClient({ claim_operations_notifications: [ops] });
  const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
    const body = JSON.parse(String(options?.body));
    assert.equal(body.from, "no-reply@dynamicsolvents.co.za");
    assert.equal(body.reply_to, "info@dynamicsolvents.co.za");
    assert.deepEqual(body.to, ["staff@example.test"]);
    assert.equal(new Headers(options?.headers).get("Idempotency-Key"), ops.idempotency_key);
    return Response.json({ id: "resend-message-id" });
  };
  const result = await processNotifications(client, fetcher as typeof fetch, config);
  assert.equal(result.operations.accepted, 1);
  assert.deepEqual(calls.find((call) => call.name === "finish_operations_notification")?.args,
    { p_id: id, p_token: token, p_sent: true, p_provider_id: "resend-message-id" });
});

test("inactive membership prevents send and releases lease for retry", async () => {
  const ops = { id, lease_token: token, organization_id: id, recipient_membership_id: id, idempotency_key: "alert-key" };
  const { client, calls, deactivate } = fakeClient({ claim_operations_notifications: [ops] });
  deactivate();
  let requests = 0;
  const result = await processNotifications(client, (async () => { requests++; return Response.json({ id: "x" }); }) as typeof fetch, config);
  assert.equal(requests, 0);
  assert.equal(result.operations.failed, 1);
  assert.equal(calls.find((call) => call.name === "finish_operations_notification")?.args.p_sent, false);
});

test("lost finish lease is reported and the next claim can retry with the same key", async () => {
  const career = { id, lease_token: token, application_id: id, email: "applicant@example.test" };
  const { client, calls } = fakeClient({ claim_career_acknowledgements: [career] });
  const original = client.rpc.bind(client);
  client.rpc = async (name, args) => name === "finish_career_acknowledgement"
    ? { data: null, error: new Error("lease expired") } : original(name, args);
  const keys: string[] = [];
  const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
    keys.push(new Headers(options?.headers).get("Idempotency-Key") ?? "");
    return Response.json({ id: "same-provider-message" });
  };
  const first = await processNotifications(client, fetcher as typeof fetch, config);
  const second = await processNotifications(client, fetcher as typeof fetch, config);
  assert.equal(first.career.finishFailed, 1);
  assert.equal(second.career.finishFailed, 1);
  assert.deepEqual(keys, [`career-ack-${id}`, `career-ack-${id}`]);
  assert.equal(calls.filter((call) => call.name === "claim_career_acknowledgements").length, 2);
});

test("queued invitations use the confirmation page and a stable provider key", async () => {
  const invitation = { id, request_id: id, lease_token: token, canonical_email: "person@example.test",
    account_confirmed: false, token_hash: "private-token", link_type: "invite" };
  const { client, calls } = fakeClient({ claim_staff_invitation_delivery: [invitation] });
  const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
    const body = JSON.parse(String(options?.body));
    assert.equal(body.to[0], "person@example.test");
    assert.match(body.text, /\/auth\/confirm\?token_hash=private-token&type=invite&intent=setup/);
    assert.equal(new Headers(options?.headers).get("Idempotency-Key"), `staff-invitation-${id}`);
    return Response.json({ id: "provider-message" });
  };
  const result = await processNotifications(client, fetcher as typeof fetch, config);
  assert.equal(result.invitation.accepted, 1);
  assert.deepEqual(calls.find(call => call.name === "finish_staff_invitation_delivery")?.args,
    { p_id: id, p_token: token, p_accepted: true, p_provider_id: "provider-message" });
});

test("enquiry reminder resolves its current owner before sending", async () => {
  const reminder = { id, lease_token: token, enquiry_id: id, organization_id: id,
    recipient_membership_id: id, kind: "first_response" };
  const { client, calls, deactivate } = fakeClient({ claim_enquiry_reminders: [reminder] });
  const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
    const body = JSON.parse(String(options?.body));
    assert.deepEqual(body.to, ["staff@example.test"]);
    assert.equal(new Headers(options?.headers).get("Idempotency-Key"), `enquiry-reminder-${id}`);
    return Response.json({ id: "provider-message" });
  };
  assert.equal((await processNotifications(client, fetcher as typeof fetch, config)).reminder.accepted, 1);
  assert.deepEqual(calls.find(call => call.name === "finish_enquiry_reminder")?.args,
    { p_id: id, p_token: token, p_sent: true });
  deactivate();
  let sends = 0;
  const rejected = await processNotifications(client, (async () => { sends++; return Response.json({}); }) as typeof fetch, config);
  assert.equal(rejected.reminder.failed, 1);
  assert.equal(sends, 0);
});

test("customer contact and quote confirmations are minimal, branded and independent from staff failure", async () => {
  for (const kind of ["contact", "quote"]) {
    const { client, calls } = fakeClient({
      claim_customer_enquiry_confirmations: [{ id, lease_token: token, enquiry_id: id, recipient: "customer@example.test", kind, subject: "Private cargo details <script>" }],
      claim_enquiry_notifications: new Error("staff claim unavailable"),
    });
    const keys: string[] = [];
    const result = await processNotifications(client, (async (_url, options) => {
      const body = JSON.parse(String(options?.body));
      assert.deepEqual(body.to, ["customer@example.test"]);
      assert.equal(body.from, "no-reply@dynamicsolvents.co.za");
      assert.equal(body.reply_to, "info@dynamicsolvents.co.za");
      assert.ok(body.text.includes(id));
      assert.ok(body.html.includes('alt="Dynamic Solvents"'));
      assert.ok(body.html.includes('src="https://portal.example.test/dynamic-solvents-logo.png"'));
      assert.ok(!body.html.includes("Private cargo"));
      if (kind === "quote") assert.ok(body.text.includes("does not confirm pricing"));
      keys.push(new Headers(options?.headers).get("Idempotency-Key")!);
      return Response.json({ id: "test-customer-receipt" });
    }) as typeof fetch, config);
    assert.equal(result.customer.accepted, 1);
    assert.equal(result.enquiry.claimFailed, true);
    assert.deepEqual(keys, [`customer-enquiry-${id}`]);
    assert.equal(calls.find(c => c.name === "finish_customer_enquiry_confirmation")?.args.p_sent, true);
  }
});

test("customer provider failure retries with the same key while staff delivery succeeds", async () => {
  const customer = { id, lease_token: token, enquiry_id: id, recipient: "customer@example.test", kind: "quote" };
  const staff = { id, lease_token: token, enquiry_id: id, recipient: "info@dynamicsolvents.co.za", kind: "quote" };
  const { client, calls } = fakeClient({ claim_customer_enquiry_confirmations: [customer], claim_enquiry_notifications: [staff] });
  const keys: string[] = [];
  let fail = true;
  const fetcher = (async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    if (body.to[0] === "customer@example.test") {
      keys.push(new Headers(options?.headers).get("Idempotency-Key")!);
      if (fail) throw new Error("Temporary outage");
    }
    return Response.json({ id: "accepted" });
  }) as typeof fetch;
  const first = await processNotifications(client, fetcher, config);
  assert.equal(first.customer.failed, 1);
  assert.equal(first.enquiry.accepted, 1);
  assert.equal(calls.find(c => c.name === "finish_customer_enquiry_confirmation")?.args.p_sent, false);
  fail = false;
  const retry = await processNotifications(client, fetcher, config);
  assert.equal(retry.customer.accepted, 1);
  assert.deepEqual(keys, [`customer-enquiry-${id}`, `customer-enquiry-${id}`]);
});

test("dedicated public worker does not claim other queues or run escalations", async () => {
  const { processPublicEnquiryNotifications } = await import("../supabase/functions/_shared/notification-worker");
  const { client, calls } = fakeClient({});
  await processPublicEnquiryNotifications(client, fetch, config);
  assert.deepEqual(calls.map(c => c.name), ["claim_customer_enquiry_confirmations", "claim_enquiry_notifications"]);
});

test("scheduler digest authentication rejects missing, malformed and incorrect tokens", async () => {
  const { authorizedByDigest } = await import("../supabase/functions/_shared/notification-worker");
  const secret = "scheduler-test-token-".repeat(3);
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))), b => b.toString(16).padStart(2,"0")).join("");
  const request = (token?: string) => new Request("https://example.test", { headers: token ? {"x-enquiry-worker-token":token} : {} });
  assert.equal(await authorizedByDigest(request(),digest),false);
  assert.equal(await authorizedByDigest(request("bad"),digest),false);
  assert.equal(await authorizedByDigest(request("wrong".repeat(10)),digest),false);
  assert.equal(await authorizedByDigest(request(secret),"invalid"),false);
  assert.equal(await authorizedByDigest(request(secret),digest),true);
});
