import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../../lib/supabase/auth";
import { validUuid } from "../../../../../lib/operations/client-portal";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = body?.action;
  const admin = createSupabaseAdminClient();
  if (action === "create") {
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (name.length < 2 || name.length > 160) return NextResponse.json({ error: "Invalid client name." }, { status: 400 });
    const { data, error } = await admin.from("client_organizations").insert({ operator_organization_id: actor.membership.organization_id,
      display_name: name }).select("id,display_name").single();
    return error ? NextResponse.json({ error: "Client could not be created." }, { status: 503 }) : NextResponse.json({ client: data }, { status: 201 });
  }
  if (action === "revoke_member" && validUuid(body?.membershipId)) {
    const { data, error } = await admin.from("client_memberships").update({ is_active: false, revoked_at: new Date().toISOString() })
      .eq("id", body.membershipId).eq("operator_organization_id", actor.membership.organization_id)
      .eq("is_active", true).select("id").maybeSingle();
    return error || !data ? NextResponse.json({ error: "Membership unavailable." }, { status: 404 }) : NextResponse.json({ revoked: true });
  }
  return NextResponse.json({ error: "Invalid command." }, { status: 400 });
}
