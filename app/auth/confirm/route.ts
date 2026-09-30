import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (!tokenHash || (type !== "invite" && type !== "recovery"))
    return NextResponse.redirect(new URL("/login?error=recovery", url.origin), 303);
  const safeToken = tokenHash.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accept DS invitation</title><main><h1>Accept your Dynamic Solvents invitation</h1><p>Continue to set up your password.</p><form method="post"><input type="hidden" name="token_hash" value="${safeToken}"><input type="hidden" name="type" value="${type}"><button type="submit">Accept invitation</button></form></main></html>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'none'; form-action 'self'; base-uri 'none'" },
  });
}

export async function POST(request: Request) {
  const trustedOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.redirect(new URL("/login?error=recovery", trustedOrigin), 303);
  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get("token_hash");
  const type = form?.get("type");
  if (typeof tokenHash === "string" && tokenHash.length <= 4096 && (type === "invite" || type === "recovery")) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL("/login/reset", trustedOrigin), 303);
  }
  return NextResponse.redirect(new URL("/login?error=recovery", trustedOrigin), 303);
}
