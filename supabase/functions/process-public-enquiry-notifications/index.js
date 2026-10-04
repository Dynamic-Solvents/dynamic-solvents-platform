import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { authorizedByDigest, processPublicEnquiryNotifications, validateConfig } from "../_shared/notification-worker.ts";
import { SCHEDULER_TOKEN_DIGEST } from "./scheduler-config.ts";

Deno.serve(async request => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!await authorizedByDigest(request, SCHEDULER_TOKEN_DIGEST)) return new Response(null, { status: 401 });
  let config;
  try {
    config = validateConfig({
      EMAIL_FROM: Deno.env.get("EMAIL_FROM"),
      EMAIL_PROVIDER_API_KEY: Deno.env.get("EMAIL_PROVIDER_API_KEY"),
      NEXT_PUBLIC_PORTAL_URL: "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site",
    });
    if (config.from !== "no-reply@dynamicsolvents.co.za") throw new Error("sender");
  } catch { return Response.json({ error: "public email configuration unavailable" }, { status: 503 }); }
  const client = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    let lastSend = 0;
    const pacedFetch = async (...args) => {
      const wait = Math.max(0, 600 - (Date.now() - lastSend));
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
      lastSend = Date.now();
      return fetch(...args);
    };
    const queues = await processPublicEnquiryNotifications(client, pacedFetch, config);
    const failed = Object.values(queues).some(q => q.claimFailed || q.failed > 0 || q.finishFailed > 0);
    return Response.json({ queues }, { status: failed ? 503 : 200 });
  } catch { return Response.json({ error: "public email worker failed" }, { status: 503 }); }
});
