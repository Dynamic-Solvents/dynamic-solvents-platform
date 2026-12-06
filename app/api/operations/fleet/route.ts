import { NextResponse } from "next/server";
import { fleetFreshness } from "../../../../lib/phase4/fleet";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership, requirePortalAdmin } from "../../../../lib/supabase/auth";

import { handleSubmission } from "../../../../lib/operations/submissions";
import { DomainError } from "../../../../lib/operations/errors";

const privateHeaders = { "cache-control": "private, no-store" };
export async function GET() {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  try {
    const org = actor.membership.organization_id, admin = createSupabaseAdminClient();
    const [vehicles, control] = await Promise.all([
      admin.from("fleet_latest_observations").select("vehicle_id,reference,tracker_identifier,active,observed_at,received_at,latitude,longitude,movement_id,assignment_id").eq("organization_id", org).order("reference"),
      admin.from("phase4_adapter_controls").select("enabled,last_success_at,last_attempt_at,last_error,expected_interval_minutes").eq("organization_id", org).eq("provider", "ezitrack").maybeSingle(),
    ]);
    if (vehicles.error || control.error) throw new Error("query failed");
    const sync = control.data, now = new Date().toISOString();
    return NextResponse.json({ adapter: sync?.enabled ? "enabled" : "disabled", lastSuccessAt: sync?.last_success_at ?? null,
      lastError: sync?.last_error ?? null, vehicles: (vehicles.data ?? []).map((vehicle) => ({ ...vehicle,
        freshness: sync?.enabled ? fleetFreshness(vehicle.observed_at, sync.last_success_at, now, Math.max(1, (sync.expected_interval_minutes ?? 15) * 2)) : "unavailable" })) }, { headers: privateHeaders });
  } catch { return NextResponse.json({ error: "Fleet data is unavailable." }, { status: 503, headers: privateHeaders }); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers: privateHeaders });
  return handleSubmission(request,{maxBytes:4096,resultKey:"id",failureMessage:"Vehicle registration conflicts with current records. Review the fleet before starting another submission.",parse(value:unknown){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new DomainError("INVALID_INPUT","Invalid vehicle.");
    const input=value as Record<string,unknown>;if(typeof input.reference!=="string"||(input.trackerIdentifier!=null&&typeof input.trackerIdentifier!=="string"))throw new DomainError("INVALID_INPUT","Invalid vehicle.");
    const reference=input.reference.trim(),tracker=String(input.trackerIdentifier??"").trim();
    if(reference.length<2||reference.length>80||(tracker.length>0&&tracker.length<2)||tracker.length>120)throw new DomainError("INVALID_INPUT","Invalid vehicle.");
    return {reference,trackerIdentifier:tracker||null};
  },execute:(input,key)=>createSupabaseAdminClient().rpc("submit_workspace_registry",{p_actor:actor.membership.id,p_submission_id:key,p_kind:"fleet",p_input:input})});
}
