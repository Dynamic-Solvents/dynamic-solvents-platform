import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { parseEnquiryCommand } from "../../../../lib/enquiries/command";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

const MANAGERS = new Set(["administrator", "portal_admin", "director_manager"]);
function safeRequest(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function GET() {
  const identity = await getStaffMembership();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const cover = await admin.from("enquiry_triage_config").select("cover_membership_id,cover_from,cover_until")
    .eq("organization_id", identity.membership.organization_id).maybeSingle();
  if (cover.error) return NextResponse.json({ error: "Enquiries are temporarily unavailable." }, { status: 503 });
  const activeCover = cover.data?.cover_membership_id === identity.membership.id &&
    Date.parse(cover.data.cover_from ?? "") <= Date.now() && Date.parse(cover.data.cover_until ?? "") > Date.now();
  const canTriage = MANAGERS.has(identity.membership.role) || activeCover;
  let query = admin.from("enquiries").select("id,kind,name,email,company,phone,subject,message,details,status,outcome,assigned_membership_id,followup_at,version,linked_job_id,created_at,updated_at")
    .eq("organization_id", identity.membership.organization_id).order("created_at", { ascending: false }).limit(200);
  if (!canTriage) query = query.eq("assigned_membership_id", identity.membership.id);
  const [{ data: enquiries, error }, { data: members, error: memberError }] = await Promise.all([
    query,
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", identity.membership.organization_id).eq("is_active", true).order("display_name"),
  ]);
  if (error || memberError) return NextResponse.json({ error: "Enquiries are temporarily unavailable." }, { status: 503 });
  const ids = (enquiries ?? []).map((enquiry) => enquiry.id);
  const { data: history, error: historyError } = ids.length ? await admin.from("enquiry_history")
    .select("id,enquiry_id,actor_membership_id,action,note,created_at")
    .eq("organization_id", identity.membership.organization_id).in("enquiry_id", ids).order("created_at", { ascending: true }).limit(1000)
    : { data: [], error: null };
  if (historyError) return NextResponse.json({ error: "Enquiry history is temporarily unavailable." }, { status: 503 });
  return NextResponse.json({ enquiries: enquiries ?? [], members: members ?? [], history: history ?? [], canTriage });
}

export async function PATCH(request: Request) {
  if (!safeRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const identity = await getStaffMembership();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const body = await readLimitedJson(request, 32_768);
  if (!body.ok) return NextResponse.json({ error: "Invalid or oversized command." }, { status: 400 });
  try {
    const command = parseEnquiryCommand(body.value);
    const { data, error } = await createSupabaseAdminClient().rpc("command_enquiry", {
      p_actor_membership_id: identity.membership.id, ...command,
    });
    if (error) return NextResponse.json({ error: "The enquiry changed or this action is not allowed. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ enquiry: data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid enquiry command." }, { status: 400 });
  }
}
