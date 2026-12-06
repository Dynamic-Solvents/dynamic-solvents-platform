import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership, requirePortalAdmin } from "../../../../lib/supabase/auth";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { DomainError } from "../../../../lib/operations/errors";

const headers = { "cache-control": "private, no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;
export async function GET() {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers });
  try {
    const admin = createSupabaseAdminClient(), org = actor.membership.organization_id;
    const [alerts, outbox, issues, roster, members, workspaceEmail] = await Promise.all([
      admin.from("alerts").select("id,title,severity,status,acknowledgement_due_at,acknowledged_at,escalation_level,shipment_id").eq("organization_id", org).eq("severity", "critical").order("created_at", { ascending: false }).limit(100),
      admin.from("notification_outbox").select("id,alert_id,status,attempt_count,last_error,recipient_membership_id,escalation_level,created_at").eq("organization_id", org).in("status", ["failed", "dead_letter", "processing"]).order("created_at", { ascending: false }).limit(100),
      admin.from("phase4_escalation_issues").select("id,alert_id,escalation_level,reason,created_at").eq("organization_id", org).order("created_at", { ascending: false }).limit(100),
      admin.from("phase4_duty_roster").select("id,director_membership_id,starts_at,ends_at").eq("organization_id", org).gte("ends_at", new Date().toISOString()).order("starts_at").limit(100),
      admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", org).eq("is_active", true).order("display_name"),
      admin.rpc("workspace_email_status",{p_actor:actor.membership.id}),
    ]);
    if (alerts.error || outbox.error || issues.error || roster.error || members.error || workspaceEmail.error) throw new Error("query failed");
    return NextResponse.json({ alerts: alerts.data, outbox: outbox.data, issues: issues.data, roster: roster.data, members: members.data, workspaceEmail:workspaceEmail.data }, { headers });
  } catch { return NextResponse.json({ error: "Notifications are unavailable." }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers });
  return handleSubmission(request,{maxBytes:4096,resultKey:"id",failureMessage:"Schedule was not confirmed. Check the current duty roster or absences before starting another submission.",parse(value:unknown){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new DomainError("INVALID_INPUT","Invalid schedule.");
    const input=value as Record<string,unknown>,starts=String(input.startsAt??""),ends=String(input.endsAt??"");
    if(!["duty","absence"].includes(String(input.action))||!uuid.test(String(input.memberId))||![starts,ends].every(time=>/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(time)&&Number.isFinite(Date.parse(time)))||Date.parse(ends)<=Date.parse(starts))throw new DomainError("INVALID_INPUT","Choose a member and valid time period with a time zone.");
    return {action:String(input.action),memberId:String(input.memberId).toLowerCase(),startsAt:new Date(starts).toISOString(),endsAt:new Date(ends).toISOString()};
  },execute:(input,key)=>createSupabaseAdminClient().rpc("submit_workspace_registry",{p_actor:actor.membership.id,p_submission_id:key,p_kind:input.action,p_input:input})});
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers });
  return handleSubmission(request,{maxBytes:1024,resultKey:"id",successStatus:200,failureMessage:"Alert was not acknowledged. Review the current alert and your ownership before retrying.",parse(value:unknown){
    if(!value||typeof value!=="object"||Array.isArray(value)||!uuid.test(String((value as Record<string,unknown>).alertId)))throw new DomainError("INVALID_INPUT","Invalid alert.");
    return {alertId:String((value as Record<string,unknown>).alertId).toLowerCase()};
  },execute:(input,key)=>createSupabaseAdminClient().rpc("submit_workspace_registry",{p_actor:actor.membership.id,p_submission_id:key,p_kind:"acknowledge",p_input:input})});
}
