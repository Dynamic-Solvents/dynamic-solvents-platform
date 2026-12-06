// Supabase Edge entrypoint. The dedicated invocation secret is checked before any privileged client is created.
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { authorized, processNotifications, validateConfig } from "../_shared/notification-worker.ts";

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!await authorized(request, Deno.env.get("WORKER_INVOKE_SECRET"))) {
    return new Response(null, { status: 401 });
  }
  const databaseUrl = Deno.env.get("SUPABASE_URL");
  const databaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  let config;
  try {
    config = validateConfig({
      EMAIL_PROVIDER_API_KEY: Deno.env.get("EMAIL_PROVIDER_API_KEY"),
      EMAIL_FROM: Deno.env.get("EMAIL_FROM"),
      NEXT_PUBLIC_PORTAL_URL: Deno.env.get("NEXT_PUBLIC_PORTAL_URL"),
    });
    if (!databaseUrl || new URL(databaseUrl).protocol !== "https:" || !databaseKey) throw new Error("configuration");
  } catch {
    return Response.json({ error: "worker configuration unavailable" }, { status: 503 });
  }
  const client = createClient(databaseUrl, databaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const queues = await processNotifications(client, fetch, config);
    const failed = Object.values(queues).some((result) => "claimFailed" in result
      ? result.claimFailed || result.failed > 0 || result.finishFailed > 0 : result.failed);
    return Response.json({ queues }, { status: failed ? 503 : 200 });
  } catch {
    return Response.json({ error: "worker failed" }, { status: 503 });
  }
});
