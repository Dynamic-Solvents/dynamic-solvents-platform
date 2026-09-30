import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { parseDriverReport, parseProof, record, sha256 } from "../../../../lib/operations/driver-input";
import { driverSessionHash, privateBody, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
export async function POST(request: Request) {
  let report: ReturnType<typeof parseDriverReport>, proof: ReturnType<typeof parseProof>;
  try {
    const body=record(await privateBody(request,2900000));
    report=parseDriverReport(body.report); proof=parseProof(body.proof);
    if(report.kind === "completion" && !proof) throw new Error("Completion requires a photo or document.");
  } catch(error) { return privateJson({error:error instanceof Error ? error.message : "Invalid report."},400); }
  try {
    const hash=await driverSessionHash(); if(!hash) return rpcFailure({code:"42501"});
    const admin=createSupabaseAdminClient();
    const {data:task,error:accessError}=await admin.rpc("read_driver_task",{p_session_hash:hash});
    if(accessError) return rpcFailure(accessError);
    if(task.grantId !== report.grantId) return rpcFailure({code:"42501"});
    const proofHash=proof ? await sha256(proof.bytes) : null;
    const payloadHash=await sha256(JSON.stringify({report,proofHash}));
    const path=proof ? `${report.grantId}/${report.id}/${proofHash}` : null;
    // Validate retries before writing storage: one event ID cannot acquire new proof.
    const {data:existing,error:lookupError}=await admin.from("driver_reports").select("access_id,payload_hash").eq("id",report.id).maybeSingle();
    if(lookupError) return rpcFailure(lookupError);
    if(existing && (existing.access_id !== report.grantId || existing.payload_hash !== payloadHash)) return rpcFailure({code:"23505"});
    if(!existing && Array.isArray(task.reports) && task.reports.length >= 200) return rpcFailure({code:"23514"});
    if(proof && path && !existing) {
      const {error}=await admin.storage.from("driver-evidence").upload(path,proof.bytes,{contentType:proof.mime,upsert:false});
      // A lost response can leave the immutable hash-addressed object in storage.
      if(error) {
        const previous=await admin.storage.from("driver-evidence").download(path);
        if(previous.error || !previous.data || await sha256(new Uint8Array(await previous.data.arrayBuffer())) !== proofHash) return rpcFailure(null);
      }
    }
    const {data,error}=await admin.rpc("submit_driver_report",{p_session_hash:hash,p_report:report,p_hash:payloadHash,p_proof_path:path,p_proof_sha:proofHash});
    return error ? rpcFailure(error) : privateJson(data);
  } catch { return rpcFailure(null); }
}
