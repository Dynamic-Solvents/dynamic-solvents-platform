import { outsourcingOrigin } from "./outsourcing-links.mjs";
export function workspaceEmailConfiguration(env) {
 const origin=outsourcingOrigin(env.NEXT_PUBLIC_PORTAL_URL);
 if(!env.EMAIL_PROVIDER_API_KEY||!/^(?:no-reply@dynamicsolvents\.co\.za|[^<>\s@]+@notify\.dynamicsolvents\.co\.za)$/.test(env.EMAIL_FROM??""))throw new Error("Workspace email configuration is incomplete.");
 return {origin,apiKey:env.EMAIL_PROVIDER_API_KEY,from:env.EMAIL_FROM};
}
export function workspaceEmail(payload,origin){
 const subjects={client_update:"A shipment update is available",client_booking:"Your booking request has an update",client_document:"A shared document is available",driver_assignment:"A movement is assigned to you",staff_event:"Workspace review requires attention"};
 const workspace=payload.workspace,subject=subjects[payload.kind];
 if(!["staff","client","driver"].includes(workspace)||!subject||typeof payload.to!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.to)||payload.to.length>254)throw new Error("Invalid workspace email payload.");
 return {to:[payload.to],subject:`Dynamic Solvents — ${subject}`,text:`${subject}.\n\nSign in to your Dynamic Solvents workspace to review the current details:\n${origin}/notifications/${workspace}\n\nReading a notification does not approve work or acknowledge a critical alert. For urgent matters, use your agreed operations contact.\n\nDynamic Solvents`};
}
export async function processWorkspaceEmail({client,env,fetchImpl=fetch}){
 const config=workspaceEmailConfiguration(env),claimed=await client.rpc("claim_workspace_email",{p_limit:5});
 if(claimed.error||!Array.isArray(claimed.data))throw new Error("Workspace email queue is unavailable.");
 const result={sent:0,pending:0,review:0,cancelled:0,leaseLost:0};
 for(const item of claimed.data){let sent=false,providerId=null,permanent=false,cancel=false;
  try{
   const fetched=await client.rpc("workspace_email_payload",{p_id:item.id,p_lease:item.lease_token});
   if(!fetched.error&&fetched.data){
    if(fetched.data.cancelled===true)cancel=true;
    else{
     const body=JSON.stringify({from:config.from,...workspaceEmail(fetched.data,config.origin)});
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body))),byte=>byte.toString(16).padStart(2,"0")).join("");
     const bound=await client.rpc("bind_workspace_email_body",{p_id:item.id,p_lease:item.lease_token,p_hash:hash});
     if(bound.error)throw new Error("Body confirmation unavailable.");
     if(bound.data!==true)permanent=true;
     else{
      const response=await fetchImpl("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(15000),headers:{authorization:`Bearer ${config.apiKey}`,"content-type":"application/json","Idempotency-Key":`workspace-update/${item.id}`},body});
      if(response.ok){const receipt=await response.json().catch(()=>null);providerId=typeof receipt?.id==="string"&&receipt.id.length>0?receipt.id:null;sent=providerId!==null;permanent=!sent;}
      else permanent=response.status>=400&&response.status<500&&![408,429].includes(response.status);
     }
    }
   }
  }catch{/* No recipient, secret or content is logged. Retry only inside the fenced window. */}
  const finished=await client.rpc("finish_workspace_email",{p_id:item.id,p_lease:item.lease_token,p_sent:sent,p_provider_id:providerId,p_permanent:permanent,p_cancel:cancel});
  if(finished.error||finished.data!==true)result.leaseLost++;else if(sent)result.sent++;else if(cancel)result.cancelled++;else if(permanent||item.attempt_count>=8)result.review++;else result.pending++;
 }
 return result;
}
