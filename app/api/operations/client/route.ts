import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { validUuid } from "../../../../lib/operations/client-portal";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";

export async function GET() {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const [clients, requests] = await Promise.all([
    admin.from("client_organizations").select("id,display_name").eq("operator_organization_id", actor.membership.organization_id).eq("is_active", true),
    admin.from("client_requests").select("id,client_organization_id,reference,details,status,created_at")
      .eq("operator_organization_id", actor.membership.organization_id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (clients.error || requests.error) return NextResponse.json({ error: "Client data unavailable." }, { status: 503 });
  return NextResponse.json({ clients: clients.data ?? [], requests: requests.data ?? [] });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const command = body?.command;
  if (!body || !["link_job","milestone","share","revoke_share"].includes(String(command)) || !validUuid(body.jobId))
    return NextResponse.json({ error: "Invalid command." }, { status: 400 });
  if ((command === "link_job" && !validUuid(body.clientId)) || (command === "share" && !validUuid(body.documentId)) ||
    (command === "revoke_share" && !validUuid(body.shareId)) || (body.requestId && !validUuid(body.requestId)))
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  const client = await createSupabaseServerClient();
  const { data, error } = await client.rpc("command_client_publication", {
    actor_membership_id: actor.membership.id, command, payload: body,
  });
  if (error) return NextResponse.json({ error: "The publication could not be saved. Check the job, client and document state." }, { status: 409 });
  return NextResponse.json({ id: data });
}
