// ruleid: ds-no-privileged-supabase-in-client-component
"use client";

import { createSupabaseAdminClient } from "../../../lib/supabase/admin";

// ruleid: ds-no-browser-exposed-secrets
const blocked = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;
// ok: ds-no-browser-exposed-secrets
const allowed = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
void [createSupabaseAdminClient, blocked, allowed];
