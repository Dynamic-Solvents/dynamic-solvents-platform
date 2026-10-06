// The Edge entrypoint supplies the privileged database client and network boundary.
export const BATCH_LIMIT = 4;
const PROVIDER_URL = "https://api.resend.com/emails";
const PROVIDER_TIMEOUT_MS = 8_000;

export type RpcResult<T> = { data: T | null; error: unknown };
export type WorkerClient = {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<RpcResult<unknown>>;
  from(name: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        eq(column: string, value: string): { maybeSingle(): PromiseLike<RpcResult<{ user_id: string; is_active: boolean; role: string }>> };
      };
    };
  };
  auth: { admin: { getUserById(id: string): PromiseLike<{ data: { user: { email?: string } | null }; error: unknown }> } };
};

type Config = { providerKey: string; from: string; portal: string };
type Queue = "customer" | "career" | "operations" | "enquiry" | "reminder" | "invitation" | "clientInvitation";
type Item = Record<string, unknown> & { id: string; lease_token: string };
type Stats = { claimed: number; accepted: number; failed: number; finishFailed: number; claimFailed: boolean };
export type WorkerSummary = { customer: Stats; career: Stats; operations: Stats; enquiry: Stats; reminder: Stats; invitation: Stats; clientInvitation: Stats; escalations: { processed: number; failed: boolean } };

export function validateConfig(env: Record<string, string | undefined>): Config {
  const providerKey = env.EMAIL_PROVIDER_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  const portal = env.NEXT_PUBLIC_PORTAL_URL?.trim();
  if (!providerKey || !from || !portal || !/^(?:no-reply@dynamicsolvents\.co\.za|[^<>\s@]+@notify\.dynamicsolvents\.co\.za)$/i.test(from)) {
    throw new Error("worker configuration missing or invalid");
  }
  let url: URL;
  try { url = new URL(portal); } catch { throw new Error("worker configuration missing or invalid"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("worker configuration missing or invalid");
  }
  return { providerKey, from, portal: url.origin };
}

export async function authorized(request: Request, secret: string | undefined): Promise<boolean> {
  const supplied = request.headers.get("x-worker-secret");
  if (!secret || secret.length < 32 || !supplied || supplied.length > 512) return false;
  const encoder = new TextEncoder();
  const [expected, actual] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(secret)),
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
  ]);
  const left = new Uint8Array(expected), right = new Uint8Array(actual);
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left[i] ^ right[i];
  return mismatch === 0;
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function messageFor(queue: Queue, item: Item, portal: string, recipient?: string) {
  if (queue === "customer") {
    if (!validId(item.enquiry_id) || typeof item.recipient !== "string" || item.recipient.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.recipient) || !["contact", "quote"].includes(String(item.kind))) throw new Error("invalid claim");
    const heading = item.kind === "quote" ? "We’ve received your quote request" : "We’ve received your enquiry";
    const detail = item.kind === "quote"
      ? "Our team will review your requirements and contact you. This acknowledgement does not confirm pricing, availability or a booking."
      : "Our team will review your message and contact you.";
    const reference = String(item.enquiry_id);
    const text = `${heading}.\n\nReference: ${reference}\n\n${detail}\n\nFor assistance, reply to this email or contact info@dynamicsolvents.co.za.\n\nDynamic Solvents (Pty) Ltd.`;
    const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head><body style="margin:0;background:#f6f5f0;color:#143650;font-family:Arial,sans-serif"><table role="presentation" width="100%"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:560px;background:white"><tr><td style="padding:28px"><img src="https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/dynamic-solvents-logo.png" width="100" alt="Dynamic Solvents"><h1 style="font-size:24px;line-height:1.3">${heading}</h1><p style="line-height:1.6">${detail}</p><p style="line-height:1.6;overflow-wrap:anywhere">Reference: ${reference}</p><p style="line-height:1.6">For assistance, reply to this email or contact <a href="mailto:info@dynamicsolvents.co.za" style="color:#143650">info@dynamicsolvents.co.za</a>.</p><p>Dynamic Solvents (Pty) Ltd.</p></td></tr></table></td></tr></table></body></html>`;
    return { to: [item.recipient], subject: heading, text, html, key: `customer-enquiry-${reference}` };
  }
  if (queue === "invitation" || queue === "clientInvitation") {
    const requestId = queue === "clientInvitation" ? item.submission_id : item.request_id;
    const key = `${queue === "clientInvitation" ? "client" : "staff"}-invitation-${requestId}`;
    const audience = queue === "clientInvitation" ? "client workspace" : "workspace";
    if (!validId(requestId) || typeof item.canonical_email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.canonical_email) || item.canonical_email.length > 254) throw new Error("invalid claim");
    if (item.account_confirmed === true) return { to: [item.canonical_email], subject: `Your Dynamic Solvents ${audience} access`, text: `Your ${audience} access is ready. Sign in: ${portal}/login`, key };
    if (typeof item.token_hash !== "string" || !item.token_hash || item.token_hash.length > 2048 || !["invite", "recovery"].includes(String(item.link_type))) throw new Error("invalid claim");
    const link = `${portal}/auth/confirm?token_hash=${encodeURIComponent(item.token_hash)}&type=${item.link_type}&intent=setup`;
    return { to: [item.canonical_email], subject: `Your Dynamic Solvents ${audience} invitation`, text: `You have been invited to the Dynamic Solvents ${audience}. Accept your invitation: ${link}\nThis link expires soon. Contact your administrator if you need a new one.`, key };
  }
  if (queue === "career") {
    if (!validId(item.application_id) || typeof item.email !== "string" || !item.email.includes("@")) throw new Error("invalid claim");
    return { to: [item.email], subject: "Dynamic Solvents application received", text: "Thank you for applying to Dynamic Solvents. We have received your application and will contact you if there is a next step.", key: `career-ack-${item.application_id}` };
  }
  if (queue === "operations") {
    if (!recipient || typeof item.idempotency_key !== "string" || !item.idempotency_key || item.idempotency_key.length > 256) throw new Error("invalid claim");
    return { to: [recipient], subject: "Dynamic Solvents operational alert", text: `An operational alert needs your attention. Open the authenticated portal: ${portal}`, key: item.idempotency_key };
  }
  if (queue === "reminder") {
    if (!validId(item.enquiry_id) || !recipient || !["first_response", "follow_up"].includes(String(item.kind))) throw new Error("invalid claim");
    const stage = item.kind === "first_response" ? "first response" : "follow up";
    return { to: [recipient], subject: `Dynamic Solvents enquiry ${stage} reminder`, text: `An enquiry needs ${stage} review. Reference: ${item.enquiry_id}\nOpen the protected enquiry inbox: ${portal}/operations/enquiries`, key: `enquiry-reminder-${item.id}` };
  }
  if (!validId(item.enquiry_id) || item.recipient !== "info@dynamicsolvents.co.za") throw new Error("invalid claim");
  const kind = item.kind === "quote" ? "quote request" : "contact enquiry";
  return { to: [item.recipient], subject: `New Dynamic Solvents ${kind}`, text: `A new ${kind} is ready for staff review. Reference: ${item.enquiry_id}\nOpen the protected enquiry inbox: ${portal}/operations/enquiries\nDo not reply to this automated notice.`, key: `enquiry-${item.enquiry_id}` };
}

async function currentMemberEmail(client: WorkerClient, item: Item): Promise<string> {
  if (!validId(item.recipient_membership_id) || !validId(item.organization_id)) throw new Error("invalid claim");
  const membership = await client.from("organization_memberships").select("user_id,is_active,role")
    .eq("id", item.recipient_membership_id).eq("organization_id", item.organization_id).maybeSingle();
  const allowedRoles = ["administrator", "portal_admin", "director_manager", "operations_controller", "coordinator", "staff"];
  if (membership.error || !membership.data?.is_active || !validId(membership.data.user_id) ||
      !allowedRoles.includes(membership.data.role)) throw new Error("recipient unavailable");
  const user = await client.auth.admin.getUserById(membership.data.user_id);
  if (user.error || !user.data.user?.email) throw new Error("recipient unavailable");
  return user.data.user.email;
}

async function send(fetcher: typeof fetch, config: Config, message: ReturnType<typeof messageFor>): Promise<string | null> {
  const response = await fetcher(PROVIDER_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${config.providerKey}`, "content-type": "application/json", "Idempotency-Key": message.key },
    body: JSON.stringify({ from: config.from, reply_to: "info@dynamicsolvents.co.za", to: message.to, subject: message.subject, text: message.text, ...("html" in message ? { html: message.html } : {}) }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error("provider rejected");
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "id" in body && typeof body.id === "string") return body.id;
  } catch { /* A 2xx response is provider acceptance even without parseable metadata. */ }
  return null;
}

async function processQueue(queue: Queue, client: WorkerClient, fetcher: typeof fetch, config: Config): Promise<Stats> {
  const stats: Stats = { claimed: 0, accepted: 0, failed: 0, finishFailed: 0, claimFailed: false };
  const claimName = { customer: "claim_customer_enquiry_confirmations", career: "claim_career_acknowledgements", operations: "claim_operations_notifications", enquiry: "claim_enquiry_notifications", reminder: "claim_enquiry_reminders", invitation: "claim_staff_invitation_delivery", clientInvitation: "claim_client_invitation_delivery" }[queue];
  const finishName = { customer: "finish_customer_enquiry_confirmation", career: "finish_career_acknowledgement", operations: "finish_operations_notification", enquiry: "finish_enquiry_notification", reminder: "finish_enquiry_reminder", invitation: "finish_staff_invitation_delivery", clientInvitation: "finish_client_invitation_delivery" }[queue];
  let claimed: RpcResult<unknown>;
  try { claimed = await client.rpc(claimName, { p_limit: BATCH_LIMIT }); }
  catch { stats.claimFailed = true; return stats; }
  if (claimed.error || !Array.isArray(claimed.data)) { stats.claimFailed = true; return stats; }
  for (const item of claimed.data as Item[]) {
    stats.claimed++;
    let accepted = false, providerId: string | null = null;
    try {
      if (!validId(item.id) || !validId(item.lease_token)) throw new Error("invalid claim");
      if (queue === "clientInvitation") {
        const current = await client.rpc("validate_client_invitation_delivery", { p_id: item.id, p_token: item.lease_token });
        if (current.error || current.data !== true) throw new Error("Invitation access changed");
      }
      const recipient = queue === "operations" || queue === "reminder" ? await currentMemberEmail(client, item) : undefined;
      providerId = await send(fetcher, config, messageFor(queue, item, config.portal, recipient));
      accepted = true;
    } catch { /* Keep provider, recipient, and claim details out of logs. */ }
    try {
      const result = await client.rpc(finishName, {
        p_id: item.id, p_token: item.lease_token,
        ...((queue === "invitation" || queue === "clientInvitation") ? { p_accepted: accepted } : { p_sent: accepted }),
        ...(queue === "operations" || queue === "invitation" || queue === "clientInvitation" ? { p_provider_id: providerId } : {}),
      });
      if (result.error || result.data === false) throw new Error("finish failed");
      if (accepted) stats.accepted++; else stats.failed++;
    } catch { stats.finishFailed++; }
  }
  return stats;
}

export async function processNotifications(client: WorkerClient, fetcher: typeof fetch, config: Config): Promise<WorkerSummary> {
  const result: Record<string, Stats | { processed: number; failed: boolean }> = {};
  for (const queue of ["customer", "career", "operations", "enquiry", "reminder", "invitation", "clientInvitation"] as const) {
    result[queue] = await processQueue(queue, client, fetcher, config);
  }
  try {
    const escalation = await client.rpc("escalate_due_critical_alerts", { p_limit: BATCH_LIMIT });
    result.escalations = escalation.error || typeof escalation.data !== "number"
      ? { processed: 0, failed: true } : { processed: escalation.data, failed: false };
  } catch { result.escalations = { processed: 0, failed: true }; }
  return result as WorkerSummary;
}

// Existing scheduled runner can process only customer confirmations without touching other queues.
export async function processCustomerConfirmations(client: WorkerClient, fetcher: typeof fetch, config: Config): Promise<Stats> {
  return processQueue("customer", client, fetcher, config);
}

/** Only invitations explicitly requested through access-management actions. */
export async function processAccessInvitations(client: WorkerClient, fetcher: typeof fetch, config: Config): Promise<{ invitation: Stats; clientInvitation: Stats }> {
  return {
    invitation: await processQueue("invitation", client, fetcher, config),
    clientInvitation: await processQueue("clientInvitation", client, fetcher, config),
  };
}

// Dedicated scheduler processes only public intake emails.
export async function processPublicEnquiryNotifications(client: WorkerClient, fetcher: typeof fetch, config: Config): Promise<{ customer: Stats; enquiry: Stats }> {
  const customer = await processQueue("customer", client, fetcher, config);
  const enquiry = await processQueue("enquiry", client, fetcher, config);
  return { customer, enquiry };
}

export async function authorizedByDigest(request: Request, expected: string, header = "x-enquiry-worker-token"): Promise<boolean> {
  const supplied = request.headers.get(header);
  if (!/^[0-9a-f]{64}$/.test(expected) || !supplied || supplied.length < 32 || supplied.length > 128) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(supplied)));
  const expectedBytes = expected.match(/../g)!.map(byte => Number.parseInt(byte, 16));
  let mismatch = 0;
  for (let i = 0; i < digest.length; i++) mismatch |= digest[i] ^ expectedBytes[i];
  return mismatch === 0;
}
