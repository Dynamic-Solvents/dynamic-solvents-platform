import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../lib/supabase/auth";
import { parseInvitation } from "../../../../lib/supabase/auth-input";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

const GENERIC_ERROR = "We could not create that invitation. Check the details or try again later.";
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 403, headers });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator verification is required." }, { status: 403, headers });
  const body = await readLimitedJson(request, 4096);
  if (!body.ok) return NextResponse.json({ error: GENERIC_ERROR }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const input = parseInvitation(body.value);
  if (!input) return NextResponse.json({ error: GENERIC_ERROR }, { status: 400, headers });
  const requestId = input.requestId;

  try {
    const admin = createSupabaseAdminClient();
    const reservation = await admin.rpc("reserve_invitation_generation", { p_actor: actor.membership.id,
      p_email: input.email, p_role: input.role, p_name: null, p_request_id: requestId });
    if (reservation.error) throw reservation.error;
    if (reservation.data?.state === "queued") return NextResponse.json({ ok: true, deliveryStatus: "queued" }, { headers });
    if (reservation.data?.state !== "acquired" || typeof reservation.data.lease !== "string")
      return NextResponse.json({ error: "An invitation for this email is being prepared. Try again shortly.", requestId }, { status: 503, headers });
    let existingUser: { id: string; email_confirmed_at?: string | null } | undefined;
    let exhausted = true;
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      existingUser = data.users.find((user) => user.email?.trim().toLowerCase() === input.email);
      if (existingUser || data.users.length < 1000) { exhausted = false; break; }
    }
    if (exhausted) throw new Error("Auth user lookup limit reached");
    const previous = await admin.from("staff_invitations").select("status,invited_user_id")
      .eq("organization_id", actor.membership.organization_id).eq("canonical_email", input.email).maybeSingle();
    if (previous.error) throw previous.error;
    const unfinished = previous.data?.status === "pending" && previous.data.invited_user_id === existingUser?.id;
    let userId = existingUser?.id;
    const confirmed = Boolean(existingUser?.email_confirmed_at) && !unfinished;
    let tokenHash: string | undefined;
    let linkType: "invite" | "recovery" = "invite";
    if (!userId) {
      const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email: input.email });
      if (error || !data.user) throw error ?? new Error("Invitation user missing");
      userId = data.user.id;
      tokenHash = data.properties.hashed_token;
    }
    if (existingUser && !confirmed) {
      linkType = existingUser.email_confirmed_at ? "recovery" : "invite";
      const { data, error } = await admin.auth.admin.generateLink({ type: linkType, email: input.email });
      if (error) throw error;
      tokenHash = data.properties.hashed_token;
    }
    const { error: grantError } = await admin.rpc("finalize_staff_invitation_generation", {
      p_actor: actor.membership.id, p_user: userId, p_email: input.email,
      p_role: input.role, p_account_confirmed: confirmed, p_request_id: requestId,
      p_token_hash: confirmed ? null : tokenHash, p_link_type: confirmed ? null : linkType,
      p_lease: reservation.data.lease,
    });
    if (grantError) throw grantError;
    return NextResponse.json({ ok: true, status: confirmed ? "active" : "pending", deliveryStatus: "queued" }, { headers });
  } catch (error) {
    console.error("Staff invitation failed", { requestId, code: typeof error === "object" && error !== null && "code" in error ? error.code : "unknown" });
    const conflict = typeof error === "object" && error !== null && "code" in error && error.code === "23505";
    return NextResponse.json({ error: GENERIC_ERROR, requestId }, { status: conflict ? 409 : 503, headers });
  }
}
