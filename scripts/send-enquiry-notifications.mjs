// Trusted scheduled worker. Only minimal metadata leaves the protected enquiry database.
import { createClient } from "@supabase/supabase-js";
import { buildEnquiryEmail, enquiryEmailIdempotencyKey } from "../lib/enquiries/email.mjs";

if (process.argv.includes("--help")) {
  console.log("Send up to 20 due enquiry notices via Resend. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EMAIL_PROVIDER_API_KEY, EMAIL_FROM and NEXT_PUBLIC_PORTAL_URL.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const emailKey = process.env.EMAIL_PROVIDER_API_KEY, from = process.env.EMAIL_FROM, portal = process.env.NEXT_PUBLIC_PORTAL_URL;
  if (!url || !key || !emailKey || !from || !portal) throw new Error("Enquiry notification configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc("claim_enquiry_notifications", { p_limit: 20 });
  if (error) throw new Error("Could not claim enquiry notifications.");
  let sent = 0, failed = 0;
  for (const item of data) {
    let accepted = false;
    try {
      const message = buildEnquiryEmail(item, portal);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${emailKey}`, "content-type": "application/json", "Idempotency-Key": enquiryEmailIdempotencyKey(item.enquiry_id) },
        body: JSON.stringify({ from, ...message }),
      });
      accepted = response.ok;
    } catch { /* Retry when the lease finishes; do not log personal data. */ }
    const finished = await client.rpc("finish_enquiry_notification", { p_id: item.id, p_token: item.lease_token, p_sent: accepted });
    if (finished.error) { failed++; continue; }
    if (accepted) sent++; else failed++;
  }
  console.log(JSON.stringify({ sent, failed }));
  if (failed) process.exitCode = 1;
}
