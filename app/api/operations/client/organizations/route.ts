import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../../lib/supabase/auth";
import { validUuid } from "../../../../../lib/operations/client-portal";

import {handleSubmission} from "../../../../../lib/operations/submissions";
import {DomainError} from "../../../../../lib/operations/errors";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  return handleSubmission(request,{maxBytes:4096,resultKey:"id",failureMessage:"Client records changed. Review the current client and membership before starting another action.",parse(value:unknown){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new DomainError("INVALID_INPUT","Invalid client command.");
    const body=value as Record<string,unknown>;
    if(body.action==="create"&&typeof body.name==="string"&&body.name.trim().length>=2&&body.name.trim().length<=160)return {action:"create" as const,name:body.name.trim()};
    if(body.action==="revoke_member"&&validUuid(body.membershipId))return {action:"revoke_member" as const,membershipId:body.membershipId};
    throw new DomainError("INVALID_INPUT","Invalid client command.");
  },execute:(input,key)=>createSupabaseAdminClient().rpc("submit_legacy_access",{p_actor:actor.membership.id,p_submission_id:key,p_kind:input.action==="create"?"client.create":"client.revoke",p_input:input})});
}
