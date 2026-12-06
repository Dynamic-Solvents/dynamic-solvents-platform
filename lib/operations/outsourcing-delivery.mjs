import { outsourcingOrigin, outsourcingToken, outsourcingTokenHash } from "./outsourcing-links.mjs";

export function deliveryConfiguration(env) {
  const origin = outsourcingOrigin(env.NEXT_PUBLIC_PORTAL_URL);
  if (!/^[a-f0-9]{64}$/.test(env.OUTSOURCING_LINK_SECRET ?? "") || !env.EMAIL_PROVIDER_API_KEY
    || !/^(?:no-reply@dynamicsolvents\.co\.za|[^<>\s@]+@notify\.dynamicsolvents\.co\.za)$/.test(env.EMAIL_FROM ?? "")) {
    throw new Error("Outsourcing delivery configuration is incomplete.");
  }
  return { origin, secret: env.OUTSOURCING_LINK_SECRET, apiKey: env.EMAIL_PROVIDER_API_KEY, from: env.EMAIL_FROM };
}

export function outsourcingEmail(payload, origin, token) {
  const commercial = payload.kind === "offer";
  const url = `${origin}${commercial ? "/partner-offer" : "/driver/"}#${token}`;
  const lines = [`Hello ${payload.recipientName},`, "", commercial ? "Dynamic Solvents has sent you a transport appointment offer." : "Your accepted Dynamic Solvents appointment is ready for execution reporting.",
    `Shipment: ${payload.terms.shipmentReference}`];
  if (commercial) {
    const currency = payload.terms.currency;
    const digits = new Intl.NumberFormat("en-ZA", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    const cost = new Intl.NumberFormat("en-ZA", { style: "currency", currency }).format(payload.terms.amountMinor / 10 ** digits);
    lines.push(`Revision: ${payload.terms.revision}`, `Scope: ${payload.terms.scope}`, `Partner transport cost: ${cost}`, `Requested pickup: ${payload.terms.requestedPickup}`,
      "", "Review the offer and explicitly accept or decline. Acceptance does not authorize dispatch; operations confirms readiness separately.");
  } else {
    lines.push("Open your assigned movement to view instructions, report progress and submit proof for operations review.");
  }
  lines.push("", `Open your secure ${commercial ? "offer" : "execution"} link:`, url, "", `Link expires: ${payload.expiresAt}`,
    "This link was issued to you for this appointment. Keep it private. Contact Dynamic Solvents operations if the details are incorrect.");
  return { to: [payload.to], subject: commercial ? "Dynamic Solvents — transport appointment offer" : "Dynamic Solvents — movement reporting link", text: lines.join("\n") };
}

/** One bounded pass; provider acceptance, partner acceptance and staff review stay distinct. */
export async function processOutsourcingDelivery({ client, env, fetchImpl = fetch }) {
  const config = deliveryConfiguration(env); // Fail before claiming any work.
  const claimed = await client.rpc("claim_outsourcing_delivery", { p_limit: 5 });
  if (claimed.error || !Array.isArray(claimed.data)) throw new Error("Outsourcing delivery queue is unavailable.");
  const result = { sent: 0, pending: 0, review: 0, leaseLost: 0 };
  for (const item of claimed.data) {
    let sent = false, providerId = null, permanent = false;
    try {
      const fetched = await client.rpc("outsourcing_delivery_payload", { p_id: item.id, p_lease: item.lease_token });
      if (fetched.error || !fetched.data) {
        permanent = fetched.error?.code === "23514";
      } else {
        const payload = fetched.data;
        const token = await outsourcingToken(config.secret, payload.kind, payload.linkKey);
        if (await outsourcingTokenHash(token) !== payload.tokenHash) {
          permanent = true; // A key/config change requires explicit reissue, never a wrong link.
        } else {
          const response = await fetchImpl("https://api.resend.com/emails", {
            method: "POST", signal: AbortSignal.timeout(15_000),
            headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json", "Idempotency-Key": `outsourcing-delivery/${item.id}` },
            body: JSON.stringify({ from: config.from, ...outsourcingEmail(payload, config.origin, token) }),
          });
          if (response.ok) {
            const body = await response.json().catch(() => null);
            providerId = typeof body?.id === "string" && body.id.length > 0 ? body.id : null;
            sent = providerId !== null;
            permanent = !sent; // An unidentifiable acceptance needs reconciliation.
          } else permanent = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
        }
      }
    } catch { /* Keep secrets, recipients and message bodies out of worker logs. */ }
    const finished = await client.rpc("finish_outsourcing_delivery", { p_id: item.id, p_lease: item.lease_token, p_sent: sent, p_provider_id: providerId, p_permanent: permanent });
    if (finished.error || finished.data !== true) result.leaseLost++;
    else if (sent) result.sent++;
    else if (permanent || item.attempt_count >= 8) result.review++;
    else result.pending++;
  }
  return result;
}
