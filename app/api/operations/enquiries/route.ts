import { historyQuery } from "../../../../lib/operations/staff-history";
import { submissionKey } from "../../../../lib/operations/submissions";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { parseEnquiryCommand } from "../../../../lib/enquiries/command";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

function safeRequest(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function GET(request:Request) {
 const identity=await getStaffMembership();if(!identity)return NextResponse.json({error:"Staff access is required."},{status:403});
 try{
  const admin=createSupabaseAdminClient(),query=historyQuery(new URL(request.url),"enquiries",null);
  const [page,members]=await Promise.all([
   admin.rpc("read_staff_history",{p_actor:identity.membership.id,...query}),
   admin.rpc("read_staff_history",{p_actor:identity.membership.id,p_kind:"staff_members"}),
  ]);
  if(page.error||members.error)return NextResponse.json({error:"Enquiries are temporarily unavailable."},{status:503});
  return NextResponse.json({enquiries:page.data.items,nextCursor:page.data.nextCursor,members:members.data.items??[],membersCursor:members.data.nextCursor,history:[],canTriage:page.data.canTriage},{headers:{"cache-control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Invalid enquiry query."},{status:400});}
}

export async function PATCH(request: Request) {
  if (!safeRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const identity = await getStaffMembership();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const key=submissionKey(request);if(!key)return NextResponse.json({error:"A submission identifier is required."},{status:400});
  const body = await readLimitedJson(request, 32_768);
  if (!body.ok) return NextResponse.json({ error: "Invalid or oversized command." }, { status: 400 });
  try {
    const command = parseEnquiryCommand(body.value,true);
    const { data, error } = await createSupabaseAdminClient().rpc("submit_workspace_enquiry", {
      p_actor:identity.membership.id,p_submission_id:key,p_input:command,
    });
    if (error) return NextResponse.json({ error: "The enquiry changed or this action is not allowed. Refresh and try again." }, { status: 409 });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid enquiry command." }, { status: 400 });
  }
}
