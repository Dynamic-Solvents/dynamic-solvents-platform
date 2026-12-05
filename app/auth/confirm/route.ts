import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { escapedHtml } from "../../../lib/security/html";

// "same-origin", not "no-referrer": with no-referrer browsers send `Origin: null` on the form post, which the origin check rejects.
// same-origin still never sends the one-time link to another site.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (!tokenHash || tokenHash.length > 4096 || (type !== "invite" && type !== "recovery"))
    return NextResponse.redirect(new URL("/login/forgot?expired=1", url.origin), 303);
  const invite = type === "invite";
  const html = escapedHtml`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${invite ? "Accept your invitation" : "Reset your password"} | Dynamic Solvents</title><link rel="stylesheet" href="/auth-confirm.css"></head><body><section class="blue" aria-label="Dynamic Solvents portal"><span class="eyebrow">${invite ? "Welcome" : "Account recovery"}</span><p class="hero">${invite ? "Welcome to the " : "Back on the "}<em>${invite ? "workspace." : "road."}</em></p></section><div class="photo"><img src="/hero-port-truck.png" alt=""></div><main><img src="/dynamic-solvents-logo.png" alt="Dynamic Solvents" width="424" height="299"><div class="body"><h1>${invite ? "Accept your invitation" : "Open your reset link"}</h1><p>${invite ? "Continue to set your password and finish your account." : "Continue to choose a new password."}</p><form method="post" action="/auth/confirm"><input type="hidden" name="token_hash" value="${tokenHash}"><input type="hidden" name="type" value="${type}"><button type="submit">Continue</button></form><p class="fine">This extra step stops email security scanners from using your one-time link before you do.</p></div></main></body></html>`;
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Referrer-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'" },
  });
}

export async function POST(request: Request) {
  const trustedOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.redirect(new URL("/login/forgot?expired=1", trustedOrigin), 303);
  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get("token_hash");
  const type = form?.get("type");
  if (typeof tokenHash === "string" && tokenHash.length <= 4096 && (type === "invite" || type === "recovery")) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL("/login/reset", trustedOrigin), 303);
  }
  return NextResponse.redirect(new URL("/login/forgot?expired=1", trustedOrigin), 303);
}
