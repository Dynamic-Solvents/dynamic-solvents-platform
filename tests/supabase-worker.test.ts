import assert from "node:assert/strict";
import { test } from "node:test";
import { authorized, BATCH_LIMIT, processNotifications, validateConfig, type WorkerClient } from "../supabase/functions/_shared/notification-worker";

const id = "11111111-1111-4111-8111-111111111111";
const token = "22222222-2222-4222-8222-222222222222";
const config = validateConfig({
  EMAIL_PROVIDER_API_KEY: "provider-test-key",
  EMAIL_FROM: "notifications@notify.dynamicsolvents.co.za",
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
