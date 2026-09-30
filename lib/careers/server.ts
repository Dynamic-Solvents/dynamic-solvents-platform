import { createSupabaseAdminClient } from "../supabase/admin";
import { requirePortalAdmin } from "../supabase/auth";

export function careersAdmin() { return createSupabaseAdminClient(); }
export async function requireCareerAdmin() { return requirePortalAdmin(); }
export function sameOrigin(request: Request) { return request.headers.get("origin") === new URL(request.url).origin; }
export function privateResponseHeaders() { return { "cache-control": "private, no-store", "x-content-type-options": "nosniff" }; }
