// A dedicated trusted invocation gate precedes config, database access and sending.
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { authorized } from "../_shared/notification-worker.ts";
import { deliveryConfiguration, processOutsourcingDelivery } from "../../../lib/operations/outsourcing-delivery.mjs";
Deno.serve(async request => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!await authorized(request, Deno.env.get("WORKER_INVOKE_SECRET"))) return new Response(null, { status: 401 });
  const env = Object.fromEntries(["EMAIL_PROVIDER_API_KEY", "EMAIL_FROM", "NEXT_PUBLIC_PORTAL_URL", "OUTSOURCING_LINK_SECRET"].map(name => [name, Deno.env.get(name)]));
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    deliveryConfiguration(env);
    if (!url || new URL(url).protocol !== "https:" || !key) throw new Error("configuration");
  } catch { return Response.json({ error: "worker configuration unavailable" }, { status: 503 }); }
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await processOutsourcingDelivery({ client, env });
    return Response.json(result, { status: result.pending || result.review || result.leaseLost ? 503 : 200 });
  } catch { return Response.json({ error: "worker unavailable" }, { status: 503 }); }
});
