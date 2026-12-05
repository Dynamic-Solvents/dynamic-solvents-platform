import { createClient } from "@supabase/supabase-js";
import { processPublicEnquiryNotifications, validateConfig,
  type WorkerClient } from "../supabase/functions/_shared/notification-worker";

export const ENQUIRY_CRON="*/5 * * * *";
export type EnquirySchedulerEnv={
  ENQUIRY_CRON_ENABLED?:string; NEXT_PUBLIC_SUPABASE_URL?:string; SUPABASE_SERVICE_ROLE_KEY?:string;
  EMAIL_PROVIDER_API_KEY?:string; EMAIL_FROM?:string; NEXT_PUBLIC_PORTAL_URL?:string;
};
type Item={id:string;enquiry_id:string;organization_id:string;level:0|1|2;user_id:string;lease_token:string};
export async function runEnquiryTick(
  cron:string, env:EnquirySchedulerEnv,
  { client, send=fetch }: { client?:WorkerClient; send?:typeof fetch }={},
){
  if(cron!==ENQUIRY_CRON||env.ENQUIRY_CRON_ENABLED!=="1") return {state:"disabled" as const,processed:0,failed:0};
  const config=validateConfig({...env});
  const url=env.NEXT_PUBLIC_SUPABASE_URL?.trim(),key=env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if(!client){
    if(!url||!key)throw new Error("Enquiry scheduler configuration missing");
    client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}) as unknown as WorkerClient;
  }
  const go=await client.rpc("wp6_enquiry_scheduler_ready",{});
  if(go.error)throw new Error("Enquiry scheduler preflight failed");
  if(go.data!==true)return {state:"handoff_not_ready" as const,processed:0,failed:0};

  let failed=0,processed=0,lastSend=0;
  const pacedSend:typeof fetch=async (...args)=>{
    const delay=Math.max(0,600-(Date.now()-lastSend));
    if(delay)await new Promise(r=>setTimeout(r,delay));
    lastSend=Date.now();
    return send(...args);
  };
  try{
    const result=await client.rpc("escalate_due_enquiries",{p_limit:80});
    if(result.error||typeof result.data!=="number")failed++;
    else processed=result.data;
  }catch{failed++;}
  try{
    const publicQueues=await processPublicEnquiryNotifications(client,pacedSend,config);
    for(const s of Object.values(publicQueues))failed+=s.failed+s.finishFailed+Number(s.claimFailed);
  }catch{failed++;}
  try{
    const claim=await client.rpc("claim_wp6_enquiry_escalation",{p_limit:4});
    if(claim.error||!Array.isArray(claim.data))failed++;
    else for(const item of claim.data as Item[]){
      let accepted=false;
      try{
        const member=await client.auth.admin.getUserById(item.user_id);
        const email=member.data.user?.email;
        if(member.error||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Intended recipient unavailable");
        const stage=["Owner","Backup","Duty director"][item.level];
        if(!stage)throw new Error("Unknown escalation");
        const response=await pacedSend("https://api.resend.com/emails",{
          method:"POST",signal:AbortSignal.timeout(8_000),
          headers:{authorization:`Bearer ${config.providerKey}`,"content-type":"application/json","Idempotency-Key":`wp6-enquiry-${item.id}`},
          body:JSON.stringify({from:config.from,to:[email],subject:`Dynamic Solvents enquiry · ${stage}`,
            text:`An enquiry needs a first reply. Reference: ${item.enquiry_id}. Open the protected enquiry board: ${config.portal}/staff/enquiries`}),
        });
        accepted=response.ok;
      }catch{/* Leave a recorded failure; do not emit request or recipient details. */}
      try{
        const finish=await client.rpc("finish_wp6_enquiry_escalation",{p_id:item.id,p_lease:item.lease_token,p_accepted:accepted});
        if(finish.error||finish.data!==true||!accepted)failed++;
      }catch{failed++;}
    }
  }catch{failed++;}
  return {state:"ran" as const,processed,failed};
}
