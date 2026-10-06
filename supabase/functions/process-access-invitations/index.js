import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { authorizedByDigest, processAccessInvitations, validateConfig } from "../_shared/notification-worker.ts";
import { SCHEDULER_TOKEN_DIGEST } from "./scheduler-config.ts";

Deno.serve(async request => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!await authorizedByDigest(request, SCHEDULER_TOKEN_DIGEST, "x-access-worker-token")) return new Response(null, { status: 401 });
  let config;
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    config = validateConfig({ EMAIL_PROVIDER_API_KEY: Deno.env.get("EMAIL_PROVIDER_API_KEY"), EMAIL_FROM: Deno.env.get("EMAIL_FROM"), NEXT_PUBLIC_PORTAL_URL: "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site" });
    if (!url || new URL(url).protocol !== "https:" || !key) throw new Error("configuration");
  } catch { return Response.json({ error: "Invitation worker configuration unavailable" }, { status: 503 }); }
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const queues = await processAccessInvitations(client, fetch, config);
    const failed = Object.values(queues).some(queue => queue.claimFailed || queue.failed > 0 || queue.finishFailed > 0);
    return Response.json({ queues }, { status: failed ? 503 : 200 });
  } catch { return Response.json({ error: "Invitation worker unavailable" }, { status: 503 }); }
});
