import { createClient } from "@supabase/supabase-js";
import { deliveryConfiguration, processOutsourcingDelivery } from "../lib/operations/outsourcing-delivery.mjs";
if (process.argv.includes("--help")) {
  console.log("One bounded outsourcing email pass. Requires Supabase service credentials, EMAIL_PROVIDER_API_KEY, EMAIL_FROM, NEXT_PUBLIC_PORTAL_URL and OUTSOURCING_LINK_SECRET. Run only after release authorization. No deployment or scheduling is performed.");
} else {
  deliveryConfiguration(process.env);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Outsourcing worker database configuration is missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await processOutsourcingDelivery({ client, env: process.env });
  console.log(JSON.stringify(result));
  if (result.pending || result.review || result.leaseLost) process.exitCode = 1;
}
