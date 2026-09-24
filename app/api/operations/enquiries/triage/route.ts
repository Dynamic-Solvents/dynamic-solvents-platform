import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { readLimitedJson } from "../../../../../lib/enquiries/read-limited-json";
import { parseTriageSettings } from "../../../../../lib/enquiries/triage-input";

const headers = { "Cache-Control": "private, no-store" };
async function manager() {
  const actor = await getStaffMembership();
  return actor && ["administrator", "portal_admin", "director_manager"].includes(actor.membership.role) ? actor : null;
}

export async function GET() {
  const actor = await manager();
  if (!actor) return NextResponse.json({ error: "Manager access is required." }, { status: 403, headers });
  const admin = createSupabaseAdminClient(), org = actor.membership.organization_id;
  const [config, holidays, members] = await Promise.all([
    admin.from("enquiry_triage_config").select("primary_membership_id,backup_membership_id,cover_membership_id,cover_from,cover_until,enabled,calendar_covered_from,calendar_covered_until,calendar_reviewed_at")
      .eq("organization_id", org).maybeSingle(),
    admin.from("enquiry_public_holidays").select("holiday_date,label").eq("organization_id", org).order("holiday_date").limit(40),
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", org).eq("is_active", true)
      .in("role", ["administrator", "portal_admin", "director_manager", "operations_controller", "coordinator", "staff"])
      .order("display_name").limit(200),
  ]);
  if (config.error || holidays.error || members.error)
    return NextResponse.json({ error: "Triage settings are temporarily unavailable." }, { status: 503, headers });
  return NextResponse.json({ config: config.data, holidays: holidays.data ?? [], members: members.data ?? [] }, { headers });
}

export async function PUT(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  const actor = await manager();
  if (!actor) return NextResponse.json({ error: "Manager access is required." }, { status: 403, headers });
  const body = await readLimitedJson(request, 16_384);
  if (!body.ok) return NextResponse.json({ error: "Invalid or oversized settings." }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const input = parseTriageSettings(body.value);
  if (!input) return NextResponse.json({ error: "Check owners, dates and reviewed holidays." }, { status: 400, headers });
  const result = await createSupabaseAdminClient().rpc("configure_enquiry_triage", { p_actor: actor.membership.id, ...input });
  if (result.error) return NextResponse.json({ error: "Settings were not saved. Check active owners and calendar coverage." }, { status: 409, headers });
  return NextResponse.json({ ok: true }, { headers });
}
