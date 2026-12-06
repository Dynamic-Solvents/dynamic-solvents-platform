import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" };

function trustedOrigin(request: Request) {
  try { return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.url).origin; }
  catch { return new URL(request.url).origin; }
}
function validToken(value: string | null): value is string {
  return Boolean(value && value.length <= 2048 && /^[A-Za-z0-9._-]+$/.test(value));
}
function invalid(request: Request) {
  return NextResponse.redirect(new URL("/login?error=invite", trustedOrigin(request)), { status: 303, headers });
}

// Mail scanners commonly fetch GET links. Only an explicit same-origin form POST consumes the OTP.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const tokenHash = url.searchParams.get("token_hash");
  if ((type !== "invite" && type !== "recovery") || !validToken(tokenHash)) return invalid(request);
  const intent = url.searchParams.get("intent") === "setup" ? "setup" : "reset";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm workspace access</title></head><body style="font:16px system-ui;max-width:36rem;margin:4rem auto;padding:1rem"><h1>Confirm workspace access</h1><p>Continue to set up your Dynamic Solvents account.</p><form method="post" action="/auth/confirm"><input type="hidden" name="token_hash" value="${tokenHash}"><input type="hidden" name="type" value="${type}"><input type="hidden" name="intent" value="${intent}"><button type="submit">Continue</button></form></body></html>`;
  return new Response(html, { status: 200, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== trustedOrigin(request)) return invalid(request);
  if (Number(request.headers.get("content-length") ?? "0") > 4096) return invalid(request);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return invalid(request);
  let fields: URLSearchParams;
  try {
    if (!request.body) return invalid(request);
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); return invalid(request); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    fields = new URLSearchParams(body);
  } catch { return invalid(request); }
  const type = fields.get("type");
  const tokenHash = fields.get("token_hash");
  if ((type !== "invite" && type !== "recovery") || typeof tokenHash !== "string" || !validToken(tokenHash)) return invalid(request);
  try {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const path = type === "invite" || fields.get("intent") === "setup" ? "/login/setup" : "/login/reset";
      return NextResponse.redirect(new URL(path, trustedOrigin(request)), { status: 303, headers });
    }
  } catch { /* Invalid and expired links share one safe recovery path. */ }
  return invalid(request);
}
