import { NextResponse } from "next/server";
import { verifySubmission } from "@/lib/public-form-guard";
import { fingerprintEnquiry } from "@/lib/enquiries/fingerprint";
import { createEnquiryNotification } from "@/lib/enquiries/notification";
import { readLimitedJson } from "@/lib/enquiries/read-limited-json";
import { parseEnquiry } from "@/lib/enquiries/validation";

type FailureCode = "VERIFICATION_FAILED" | "INVALID_ORIGIN" | "PAYLOAD_TOO_LARGE" | "INVALID_JSON" | "SERVICE_UNAVAILABLE" | "DEPENDENCY_ERROR" | "RATE_LIMITED" | "IDEMPOTENCY_CONFLICT";

function failure(code: FailureCode, status: number) {
  return NextResponse.json({ ok: false, code }, { status });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return failure("INVALID_ORIGIN", 403);

  const body = await readLimitedJson(request, 16_384);
  if (!body.ok) return body.reason === "too_large" ? failure("PAYLOAD_TOO_LARGE", 413) : failure("INVALID_JSON", 400);

  const fields = body.value as Record<string, unknown> | null;
  const ipHash = await verifySubmission(request, fields?.["cf-turnstile-response"], fields?.kind === "quote" ? "quote" : "contact");
  if (!ipHash) return failure("VERIFICATION_FAILED", 403);
  const parsed = parseEnquiry(body.value);
  if (!parsed.ok && "bot" in parsed) return NextResponse.json({ ok: true }, { status: 202 });
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, code: "VALIDATION_ERROR", fieldErrors: parsed.fieldErrors }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hashSecret = process.env.ENQUIRY_HASH_SECRET;
  if (!url || !serviceKey || !hashSecret) return failure("SERVICE_UNAVAILABLE", 503);

  // The October RPC takes a server-owned tenant argument. The current schema
  // routes internally. Never infer tenancy from a request or retry another RPC.
  const organizationId = process.env.ENQUIRY_ORGANIZATION_ID;
  if (organizationId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
    return failure("SERVICE_UNAVAILABLE", 503);
  }

  try {
    const payloadFingerprint = await fingerprintEnquiry(parsed.value, hashSecret);
    const notification = createEnquiryNotification(parsed.value.idempotencyKey);
    const headers: Record<string, string> = { apikey: serviceKey, "content-type": "application/json" };
    // Modern secret API keys are not JWTs; use apikey while retaining legacy authentication.
    if (!serviceKey.startsWith("sb_secret_")) headers.authorization = `Bearer ${serviceKey}`;
    const response = await fetch(`${url}/rest/v1/rpc/submit_public_enquiry`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        p_enquiry: parsed.value,
        p_ip_hash: ipHash,
        p_payload_fingerprint: payloadFingerprint,
        p_notification: notification,
        ...(organizationId ? { p_organization_id: organizationId } : {}),
      }),
      cache: "no-store",
    });
    if (!response.ok) return failure("DEPENDENCY_ERROR", 502);
    const result = await response.json() as {
      rate_limited?: boolean;
      idempotency_conflict?: boolean;
      enquiry_id?: string;
    };
    if (result.rate_limited) return failure("RATE_LIMITED", 429);
    if (result.idempotency_conflict) return failure("IDEMPOTENCY_CONFLICT", 409);
    if (typeof result.enquiry_id !== "string" || !result.enquiry_id) return failure("DEPENDENCY_ERROR", 502);
    return NextResponse.json({ ok: true, enquiryId: result.enquiry_id, status: "queued" }, { status: 201 });
  } catch {
    return failure("DEPENDENCY_ERROR", 502);
  }
}
