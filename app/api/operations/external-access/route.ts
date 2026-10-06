import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getExternalManager } from "../../../../lib/external-access/server";
import { parseExternalAction, parseExternalInvitation } from "../../../../lib/external-access/input";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

const headers = { "Cache-Control": "private, no-store" };
const failure = (status = 503) => NextResponse.json({ error: "External access could not be changed. Check the account and assignment, then try again." }, { status, headers });
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;

export async function GET() {
  const actor = await getExternalManager();
  if (!actor) return failure(403);
  const admin = createSupabaseAdminClient();
  const org = actor.membership.organization_id;
  const [members, grants] = await Promise.all([
    admin.from("organization_memberships").select("id,display_name,role,is_active")
      .eq("organization_id", org).in("role", ["driver", "subcontractor"]).order("display_name").limit(500),
    admin.from("movement_access").select("id,movement_id,assignee_type,assignee_name,assignee_membership_id,driver_membership_id,expires_at,revoked_at")
      .eq("organization_id", org).is("revoked_at", null).gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(500),
  ]);
  if (members.error || grants.error) return failure();
  return NextResponse.json({ members: members.data, grants: grants.data }, { headers });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure(403);
  const body = await readLimitedJson(request, 4096);
  if (!body.ok) return failure(body.reason === "too_large" ? 413 : 400);
  const actor = await getExternalManager();
  if (!actor) return failure(403);
  const input = parseExternalInvitation(body.value);
  if (!input) return failure(400);
  const admin = createSupabaseAdminClient();
  const requestId = input.requestId;
  try {
    const reservation = await admin.rpc("reserve_invitation_generation", { p_actor: actor.membership.id,
      p_email: input.email, p_role: input.role, p_name: input.name, p_request_id: requestId });
    if (reservation.error) throw reservation.error;
    if (reservation.data?.state === "queued") return NextResponse.json({ ok: true, deliveryStatus: "queued" }, { headers });
    if (reservation.data?.state !== "acquired" || typeof reservation.data.lease !== "string")
      return NextResponse.json({ error: "An invitation for this email is being prepared. Try again shortly." }, { status: 503, headers });
    let existing: { id: string; email_confirmed_at?: string | null } | undefined;
    let exhausted = true;
    for (let page = 1; page <= 20; page++) {
      const result = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (result.error) throw result.error;
      existing = result.data.users.find(user => user.email?.trim().toLowerCase() === input.email);
      if (existing || result.data.users.length < 1000) { exhausted = false; break; }
    }
    if (exhausted) return failure();
    const previous = await admin.from("staff_invitations").select("status,invited_user_id")
      .eq("organization_id", actor.membership.organization_id).eq("canonical_email", input.email).maybeSingle();
    if (previous.error) throw previous.error;
    const unfinished = previous.data?.status === "pending" && previous.data.invited_user_id === existing?.id;
    const confirmed = Boolean(existing?.email_confirmed_at) && !unfinished;
    let userId = existing?.id;
    let tokenHash: string | undefined;
    let linkType: "invite" | "recovery" = "invite";
    if (!userId) {
      const result = await admin.auth.admin.generateLink({ type: "invite", email: input.email });
      if (result.error || !result.data.user) throw result.error ?? new Error("Auth user missing");
      userId = result.data.user.id;
      tokenHash = result.data.properties.hashed_token;
    } else if (!confirmed) {
      linkType = existing?.email_confirmed_at ? "recovery" : "invite";
      const result = await admin.auth.admin.generateLink({ type: linkType, email: input.email });
      if (result.error) throw result.error;
      tokenHash = result.data.properties.hashed_token;
    }
    const grant = await admin.rpc("finalize_external_invitation_generation", {
      p_actor: actor.membership.id, p_user: userId, p_email: input.email, p_role: input.role,
      p_name: input.name, p_account_confirmed: confirmed, p_request_id: requestId,
      p_token_hash: confirmed ? null : tokenHash, p_link_type: confirmed ? null : linkType,
      p_lease: reservation.data.lease,
    });
    if (grant.error) throw grant.error;
    return NextResponse.json({ ok: true, status: confirmed ? "active" : "pending", deliveryStatus: "queued" }, { headers });
  } catch {
    return failure(503);
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return failure(403);
  const body = await readLimitedJson(request, 4096);
  if (!body.ok) return failure(body.reason === "too_large" ? 413 : 400);
  const actor = await getExternalManager();
  if (!actor) return failure(403);
  const input = parseExternalAction(body.value);
  if (!input) return failure(400);
  const admin = createSupabaseAdminClient();
  const result = input.action === "link"
    ? await admin.rpc("assign_external_membership", { p_actor: actor.membership.id, p_access: input.accessId,
      p_membership: input.membershipId, p_request_id: crypto.randomUUID() })
    : await admin.rpc("revoke_external_membership", { p_actor: actor.membership.id,
      p_membership: input.membershipId, p_request_id: crypto.randomUUID() });
  return result.error ? failure(result.error.code === "42501" ? 403 : 409) : NextResponse.json({ ok: true }, { headers });
}
