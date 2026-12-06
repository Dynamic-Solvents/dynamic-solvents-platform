import { notificationKind,notificationScope } from '../../../../lib/profile/notification-scope';
import { createSupabaseAdminClient } from '../../../../lib/supabase/admin';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:Request){
 const params=new URL(request.url).searchParams,kind=notificationKind(params.get('workspace'));
 const raw=params.get('q')??'',q=raw.trim().replace(/[^\p{L}\p{N} -]/gu,'');
 if(!kind||q.length<2||raw.length>80)return Response.json({error:'Enter two to eighty search characters.'},{status:400,headers});
 const scope=await notificationScope(kind);if(!scope)return Response.json({error:'Workspace access required.'},{status:403,headers});
 const db=createSupabaseAdminClient();
 if(kind==='driver'){
  const response=await db.rpc('list_external_assignments',{p_user:scope.p_user});if(response.error)return Response.json({error:'Search unavailable.'},{status:503,headers});
  const list=(Array.isArray(response.data)?response.data:[]) as {id:string;reference:string;vehicle:string}[];
  return Response.json({results:list.filter(x=>`${x.reference} ${x.vehicle}`.toLocaleLowerCase().includes(q.toLocaleLowerCase())).slice(0,8).map(x=>({label:x.reference,detail:x.vehicle,href:'/assignments'}))},{headers});
 }
 let query=db.from('operations_jobs').select('id,job_number,customer_reference').eq('organization_id',scope.p_org);
 if(kind==='client')query=query.eq('client_organization_id',scope.p_client).neq('status','draft');
 const result=await query.or(`job_number.ilike.%${q}%,customer_reference.ilike.%${q}%`).order('updated_at',{ascending:false}).order('id',{ascending:false}).limit(8);
 if(result.error)return Response.json({error:'Search unavailable.'},{status:503,headers});
 return Response.json({results:(result.data??[]).map(job=>({label:job.job_number,detail:job.customer_reference??'',href:`/${kind==='client'?'client':'operations'}/jobs/${job.id}`}))},{headers});
}
