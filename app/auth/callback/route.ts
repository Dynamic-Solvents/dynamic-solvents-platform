import { NextResponse } from "next/server";
import { safePostAuthRedirect } from "../../../lib/supabase/safe-redirect";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requested = url.searchParams.get("next");
  const trustedOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;
  const next = safePostAuthRedirect(requested, trustedOrigin);
  if (code) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, trustedOrigin), 303);
  }
  return NextResponse.redirect(new URL("/login/forgot?expired=1", trustedOrigin), 303);
}
