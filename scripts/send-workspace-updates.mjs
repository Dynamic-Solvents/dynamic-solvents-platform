import { createClient } from "@supabase/supabase-js";
import { processWorkspaceEmail } from "../lib/operations/workspace-email-delivery.mjs";
if(process.argv.includes("--help")){console.log("One bounded workspace email pass. Requires verified EMAIL_FROM, EMAIL_PROVIDER_API_KEY, NEXT_PUBLIC_PORTAL_URL and Supabase service credentials. Run only after release authorization. No deployment or scheduling is performed.");}
else{
 const url=process.env.SUPABASE_URL??process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||new URL(url).protocol!=="https:"||!key)throw new Error("Supabase configuration unavailable.");
 const result=await processWorkspaceEmail({client:createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),env:process.env});console.log(JSON.stringify(result));
 if(result.pending||result.review||result.leaseLost)process.exitCode=1;
}
