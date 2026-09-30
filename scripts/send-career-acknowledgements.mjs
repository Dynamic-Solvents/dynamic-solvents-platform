// Trusted scheduled process. Database leases and provider idempotency protect retries.
import { createClient } from "@supabase/supabase-js";

if (process.argv.includes("--help")) {
  console.log("Send up to 20 queued application acknowledgements via Resend. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EMAIL_PROVIDER_API_KEY and EMAIL_FROM. Run only against an approved database.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const emailKey = process.env.EMAIL_PROVIDER_API_KEY, from = process.env.EMAIL_FROM;
  if (!url || !key || !emailKey || !from) throw new Error("Career acknowledgement configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc("claim_career_acknowledgements", { p_limit: 20 });
  if (error) throw new Error("Could not claim acknowledgements.");
  let sent = 0, failed = 0;
  for (const item of data) {
    let accepted = false;
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { authorization: `Bearer ${emailKey}`, "content-type": "application/json", "Idempotency-Key": `career-ack-${item.application_id}` },
        body: JSON.stringify({ from, to: [item.email], subject: "Dynamic Solvents application received", text: "Thank you for applying to Dynamic Solvents. We have received your application and will contact you if there is a next step." }),
      });
      accepted = response.ok;
    } catch { /* A network error is retried after the lease finishes. */ }
    const finished = await client.rpc("finish_career_acknowledgement", { p_id: item.id, p_token: item.lease_token, p_sent: accepted });
    if (finished.error) { failed++; continue; }
    if (accepted) sent++; else failed++;
  }
  console.log(JSON.stringify({ sent, failed }));
  if (failed) process.exitCode = 1;
}
