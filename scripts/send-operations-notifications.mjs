// Trusted scheduled email worker. Provider acceptance is never an alert acknowledgement.
import { createClient } from "@supabase/supabase-js";

if (process.argv.includes("--help")) {
  console.log("Send up to 20 due operations email notifications. Requires Supabase service credentials, EMAIL_PROVIDER_API_KEY, EMAIL_FROM and NEXT_PUBLIC_PORTAL_URL. Run only after release approval.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const emailKey = process.env.EMAIL_PROVIDER_API_KEY, from = process.env.EMAIL_FROM, portal = process.env.NEXT_PUBLIC_PORTAL_URL;
  if (!url || !key || !emailKey || !from || !portal) throw new Error("Operations notification configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc("claim_operations_notifications", { p_limit: 20 });
  if (error) throw new Error("Could not claim operations notifications.");
  let sent = 0, failed = 0;
  for (const item of data) {
    let accepted = false, providerId = null;
    try {
      const membership = await client.from("organization_memberships").select("user_id,is_active").eq("id", item.recipient_membership_id).eq("organization_id", item.organization_id).maybeSingle();
      if (!membership.data?.is_active) throw new Error("Recipient unavailable.");
      const user = await client.auth.admin.getUserById(membership.data.user_id);
      if (!user.data.user?.email) throw new Error("Recipient address unavailable.");
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${emailKey}`, "content-type": "application/json", "Idempotency-Key": item.idempotency_key },
        body: JSON.stringify({ from, to: [user.data.user.email], subject: "Dynamic Solvents operational alert", text: `An operational alert needs your attention. Open the authenticated portal: ${portal}` }) });
      if (response.ok) { accepted = true; const result = await response.json(); providerId = typeof result.id === "string" ? result.id : null; }
    } catch { /* Record a retry; do not leak email or alert payload to logs. */ }
    const finished = await client.rpc("finish_operations_notification", { p_id: item.id, p_token: item.lease_token, p_sent: accepted, p_provider_id: providerId });
    if (finished.error) { failed++; continue; }
    if (accepted) sent++; else failed++;
  }
  console.log(JSON.stringify({ sent, failed }));
  if (failed) process.exitCode = 1;
}
