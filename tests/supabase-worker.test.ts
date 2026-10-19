import assert from "node:assert/strict";
import { test } from "node:test";
import { authorized, authorizedByDigest, BATCH_LIMIT, processAccessInvitations, processNotifications, validateConfig, type WorkerClient } from "../supabase/functions/_shared/notification-worker";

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

test("access scheduler credentials are header-scoped and only invitation queues are claimed", async () => {
  const secret = "s".repeat(48);
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))), byte => byte.toString(16).padStart(2, "0")).join("");
  const request = new Request("https://example.test", { headers: { "x-access-worker-token": secret } });
  assert.equal(await authorizedByDigest(request, digest, "x-access-worker-token"), true);
  assert.equal(await authorizedByDigest(request, digest), false);
  const { client, calls } = fakeClient({});
  await processAccessInvitations(client, (() => { throw new Error("An empty queue must not call the provider"); }) as typeof fetch, config);
  assert.deepEqual(calls.map(call => call.name), ["claim_staff_invitation_delivery", "claim_client_invitation_delivery"]);
});

test("configuration fails closed before any claim", () => {
  assert.throws(() => validateConfig({ ...config, EMAIL_PROVIDER_API_KEY: "" }), /configuration/);
  assert.throws(() => validateConfig({ EMAIL_PROVIDER_API_KEY: "key", EMAIL_FROM: "alerts@example.com", NEXT_PUBLIC_PORTAL_URL: "https://portal.example.test" }), /configuration/);
  assert.throws(() => validateConfig({ EMAIL_PROVIDER_API_KEY: "key", EMAIL_FROM: "alerts@notify.dynamicsolvents.co.za", NEXT_PUBLIC_PORTAL_URL: "http://portal.example.test" }), /configuration/);
});

function fakeClient(claims: Record<string, unknown[] | Error | boolean>) {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  let membership = { user_id: id, is_active: true, role: "administrator" };
  const client = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      const value = claims[name];
      if (value instanceof Error) return { data: null, error: value };
      if (name.startsWith("claim_")) return { data: value ?? [], error: null };
      if (name === "validate_client_invitation_delivery") return { data: value ?? true, error: null };
      if (name === "escalate_due_critical_alerts") return { data: 0, error: null };
      return { data: null, error: null };
    },
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: membership, error: null }) }) }) }) }),
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "staff@example.test" } }, error: null }) } },
  };
  return { client: client as unknown as WorkerClient, calls, deactivate: () => { membership = { ...membership, is_active: false }; }, role: (role: string) => { membership = { ...membership, role }; } };
}

test("client invitation delivery keeps a stable provider key and gives confirmed users plain sign-in", async () => {
  for (const confirmed of [false, true]) {
    const item = { id, submission_id: id, lease_token: token, canonical_email: "client@example.test", account_confirmed: confirmed, token_hash: "opaque-test-token", link_type: "invite" };
    const { client, calls } = fakeClient({ claim_client_invitation_delivery: [item] });
    const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
      assert.equal(new Headers(options?.headers).get("Idempotency-Key"), `client-invitation-${id}`);
      const body = JSON.parse(String(options?.body));
      assert.deepEqual(body.to, ["client@example.test"]);
      if (confirmed) { assert.match(body.text, /\/login/); assert.doesNotMatch(body.text, /token_hash|opaque-test-token/); }
      else assert.match(body.text, /\/auth\/confirm\?token_hash=opaque-test-token&type=invite&intent=setup/);
      return new Response(JSON.stringify({ id: "provider-test-id" }), { status: 200 });
    };
    const result = await processNotifications(client, fetcher as typeof fetch, config);
    assert.equal(result.clientInvitation.accepted, 1);
    assert.deepEqual(calls.find(call => call.name === "finish_client_invitation_delivery")?.args, { p_id: id, p_token: token, p_accepted: true, p_provider_id: "provider-test-id" });
  }
});

test("a revoked client invitation is rechecked before calling the email provider", async () => {
  const { client, calls } = fakeClient({ claim_client_invitation_delivery: [{ id, submission_id: id, lease_token: token, canonical_email: "client@example.test", account_confirmed: true }], validate_client_invitation_delivery: false });
  const result = await processAccessInvitations(client, (() => { throw new Error("Revoked access must never call the provider"); }) as typeof fetch, config);
  assert.equal(result.clientInvitation.accepted, 0);
  assert.equal(result.clientInvitation.failed, 1);
  assert.equal(calls.find(call => call.name === "finish_client_invitation_delivery")?.args.p_accepted, false);
});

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

 test("general worker accepts canonical Directors and rejects retired roles",async()=>{
 for(const role of ["director","director_manager","portal_admin","staff"]){
 const ops={id,lease_token:token,organization_id:id,recipient_membership_id:id,idempotency_key:"role-regression"};
 const f=fakeClient({claim_operations_notifications:[ops]});f.role(role);let sends=0;
 const result=await processNotifications(f.client,(async()=>{sends++;return Response.json({id:"accepted"});}) as typeof fetch,config);
 assert.equal(sends,role==="director"?1:0);assert.equal(result.operations.accepted,role==="director"?1:0);
 }
});
