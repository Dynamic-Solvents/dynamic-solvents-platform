// Trusted scheduled escalation. Requires a real duty roster before activation.
import { createClient } from "@supabase/supabase-js";

if (process.argv.includes("--help")) {
  console.log("Escalate up to 20 due critical alerts to available backup, then on-duty director. Requires Supabase service credentials and a reviewed duty roster. Run only after release approval.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Escalation configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc("escalate_due_critical_alerts", { p_limit: 20 });
  if (error) throw new Error("Critical escalation failed.");
  const incidents=await client.rpc("escalate_operational_incidents",{p_limit:20});
  if(incidents.error)throw new Error("Operational incident escalation failed.");
  console.log(JSON.stringify({ processed: data,operationalIncidents:incidents.data }));
}
