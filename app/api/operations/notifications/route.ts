import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership, requirePortalAdmin } from "../../../../lib/supabase/auth";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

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
  const body = await readLimitedJson(request, 4096);
  if (!body.ok || !body.value || typeof body.value !== "object" || Array.isArray(body.value))
    return NextResponse.json({ error: "Invalid schedule." }, { status: !body.ok && body.reason === "too_large" ? 413 : 400, headers });
  try {
    const value = body.value as { action?: unknown; memberId?: unknown; startsAt?: unknown; endsAt?: unknown };
    if (!uuid.test(String(value.memberId))) throw new Error("Invalid member.");
    const starts = String(value.startsAt ?? ""), ends = String(value.endsAt ?? "");
    if (!Number.isFinite(Date.parse(starts)) || !Number.isFinite(Date.parse(ends)) || !/[Tt]/.test(starts) || !/[Tt]/.test(ends)) throw new Error("Invalid period.");
    const admin = createSupabaseAdminClient();
    const result = value.action === "duty" ? await admin.rpc("schedule_phase4_duty", { p_actor: actor.membership.id, p_director: value.memberId, p_start: starts, p_end: ends })
      : value.action === "absence" ? await admin.rpc("record_phase4_absence", { p_actor: actor.membership.id, p_member: value.memberId, p_start: starts, p_end: ends }) : null;
    if (!result || result.error) throw new Error("Could not save schedule.");
    return NextResponse.json({ id: result.data }, { status: 201, headers });
  } catch { return NextResponse.json({ error: "Schedule could not be saved." }, { status: 409, headers }); }
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers });
  const body = await readLimitedJson(request, 1024);
  if (!body.ok || !body.value || typeof body.value !== "object" || Array.isArray(body.value))
    return NextResponse.json({ error: "Invalid alert." }, { status: !body.ok && body.reason === "too_large" ? 413 : 400, headers });
  try {
    const value = body.value as { alertId?: unknown };
    if (!uuid.test(String(value.alertId))) throw new Error("Invalid alert.");
    const result = await createSupabaseAdminClient().rpc("acknowledge_phase4_alert", { p_actor: actor.membership.id, p_alert: value.alertId });
    if (result.error) throw result.error;
    return NextResponse.json({ ok: true }, { headers });
  } catch { return NextResponse.json({ error: "Alert could not be acknowledged by this member." }, { status: 409, headers }); }
}
