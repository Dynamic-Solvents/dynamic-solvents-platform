import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { uuid } from "../../../../../lib/operations/driver-input";
import { privateJson, rpcFailure } from "../../../../../lib/operations/driver-http";
export async function GET(_request: Request,context:{params:Promise<{id:string}>}) {
  try {
    const actor=await getStaffMembership(); if(!actor) return privateJson({error:"Staff access required."},403);
    const id=uuid((await context.params).id); const admin=createSupabaseAdminClient();
    const {data,error}=await admin.from("driver_reports").select("proof_path,scan_status").eq("id",id).eq("organization_id",actor.membership.organization_id).maybeSingle();
    if(error) return rpcFailure(error);
    if(!data?.proof_path || data.scan_status !== "clean") return privateJson({error:"Evidence unavailable or awaiting security scan."},404);
    const file=await admin.storage.from("driver-evidence").download(data.proof_path);
    if(file.error || !file.data) return rpcFailure(null);
    return new Response(file.data,{headers:{"content-type":"application/octet-stream","content-disposition":`attachment; filename="proof-${id}"`,"cache-control":"private, no-store","x-content-type-options":"nosniff","content-security-policy":"sandbox"}});
  } catch { return rpcFailure(null); }
}
