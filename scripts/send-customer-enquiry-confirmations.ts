import { createClient } from "@supabase/supabase-js";
import { processCustomerConfirmations, validateConfig, type WorkerClient } from "../supabase/functions/_shared/notification-worker.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey || new URL(url).protocol !== "https:") throw new Error("Customer notification database configuration unavailable");
const config = validateConfig(process.env);
const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const result = await processCustomerConfirmations(client as unknown as WorkerClient, fetch, config);
console.log(JSON.stringify(result));
if (result.claimFailed || result.failed || result.finishFailed) process.exitCode = 1;
