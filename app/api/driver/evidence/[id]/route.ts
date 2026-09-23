import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { uuid } from "../../../../../lib/operations/driver-input";
import { driverSessionHash, privateJson, rpcFailure } from "../../../../../lib/operations/driver-http";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}) {
  try {
    const hash=await driverSessionHash();if(!hash)return rpcFailure({code:"42501"});
    const admin=createSupabaseAdminClient();const id=uuid((await context.params).id);
    const {data:task,error}=await admin.rpc("read_driver_task",{p_session_hash:hash});if(error)return rpcFailure(error);
    const report=await admin.from("driver_reports").select("proof_path,scan_status").eq("id",id).eq("access_id",task.grantId).maybeSingle();
    if(report.error)return rpcFailure(report.error);
    if(!report.data?.proof_path || report.data.scan_status!=="clean")return privateJson({error:"Evidence unavailable or awaiting security scan."},404);
    const file=await admin.storage.from("driver-evidence").download(report.data.proof_path);
    if(file.error || !file.data)return rpcFailure(null);
    // Check again after storage access; reassignment during a download lookup
    // must not issue a lasting signed URL or release data under stale authority.
    const fresh=await admin.rpc("read_driver_task",{p_session_hash:hash});if(fresh.error)return rpcFailure(fresh.error);
    return new Response(file.data,{headers:{"content-type":"application/octet-stream","content-disposition":`attachment; filename="proof-${id}"`,"cache-control":"private, no-store","x-content-type-options":"nosniff","content-security-policy":"sandbox"}});
  } catch{return rpcFailure(null);}
}
