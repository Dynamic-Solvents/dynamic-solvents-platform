import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { driverSessionHash, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
export async function GET() {
  try {
    const hash=await driverSessionHash(); if(!hash) return rpcFailure({code:"42501"});
    const {data,error}=await createSupabaseAdminClient().rpc("read_driver_task",{p_session_hash:hash});
    return error ? rpcFailure(error) : privateJson(data);
  } catch { return rpcFailure(null); }
}
