import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { notificationKind,notificationScope } from "../../../../lib/profile/notification-scope";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request) {
 const query=new URL(request.url).searchParams,kind=notificationKind(query.get("workspace"));
 if(!kind)return Response.json({error:"Choose a valid workspace."},{status:400,headers});
 const before=query.get("before"),beforeKey=query.get("beforeKey"),unread=query.get("unread");
 if((before===null)!==(beforeKey===null)||(before!==null&&(before.length>64||!/(Z|[+-]\d\d:\d\d)$/.test(before)||!Number.isFinite(Date.parse(before))))||(beforeKey?.length??0)>200||(unread!==null&&unread!=="true"&&unread!=="false"))return Response.json({error:"Invalid notification filter."},{status:400,headers});
 const scope=await notificationScope(kind);if(!scope)return Response.json({error:"Workspace access required."},{status:403,headers});
 const result=await createSupabaseAdminClient().rpc("read_workspace_notifications",{...scope,p_before:before,p_before_key:beforeKey,p_unread:unread==="true"});
 if(result.error)return Response.json({error:"Notifications are temporarily unavailable."},{status:503,headers});
 if(query.get("mode")==="summary"){
  const unread=Number((result.data as {unreadCount?:unknown})?.unreadCount);if(!Number.isSafeInteger(unread)||unread<0)return Response.json({error:"Counts unavailable."},{status:503,headers});
  const critical=kind==="staff"?await createSupabaseAdminClient().from("alerts").select("id",{count:"exact",head:true}).eq("organization_id",scope.p_org).eq("severity","critical").eq("status","open").is("acknowledged_at",null):{count:0,error:null};
  const operational=kind==="staff"?await createSupabaseAdminClient().from("operations_incidents").select("id",{count:"exact",head:true}).eq("organization_id",scope.p_org).eq("status","open"):{count:0,error:null};
  if(critical.error||operational.error)return Response.json({error:"Counts unavailable."},{status:503,headers});
  return Response.json({unread,critical:(critical.count??0)+(operational.count??0)},{headers});
 }
 return Response.json(result.data,{headers});
}
export async function PATCH(request:Request) {
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const kind=notificationKind(new URL(request.url).searchParams.get("workspace"));if(!kind)return Response.json({error:"Choose a valid workspace."},{status:400,headers});
 const scope=await notificationScope(kind);if(!scope)return Response.json({error:"Workspace access required."},{status:403,headers});
 const body=await readLimitedJson(request,1024);
 if(!body.ok)return Response.json({error:"Invalid notification."},{status:body.reason==="too_large"?413:400,headers});
 const key=(body.value&&typeof body.value==="object"&&!Array.isArray(body.value))?(body.value as {key?:unknown}).key:null;
 if(typeof key!=="string"||!key.length||key.length>200)return Response.json({error:"Invalid notification."},{status:400,headers});
 const result=await createSupabaseAdminClient().rpc("mark_workspace_notification_read",{...scope,p_key:key});
 if(result.error)return Response.json({error:"This notification could not be marked read. Refresh your inbox."},{status:result.error.code==="42501"?403:503,headers});
 return Response.json(result.data,{headers});
}
