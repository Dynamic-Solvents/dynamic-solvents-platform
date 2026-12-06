import { NextResponse } from "next/server";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { actionBoardQuery } from "../../../../lib/operations/action-board";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();
 if(!actor||!["administrator","director","coordinator"].includes(actor.membership.role))return NextResponse.json({error:"Verified staff access required."},{status:403,headers});
 let filters;try{filters=actionBoardQuery(new URL(request.url).searchParams);}catch{return NextResponse.json({error:"Invalid action board filters."},{status:400,headers});}
 try {const result=await createSupabaseAdminClient().rpc("read_operations_action_board",{p_actor:actor.membership.id,p_view:filters.view,p_search:filters.search,p_owner:filters.owner,p_before_priority:filters.cursor?.priority??null,p_before_at:filters.cursor?.at??null,p_before_key:filters.cursor?.key??null});
 if(result.error||!result.data||!Array.isArray(result.data.items))return NextResponse.json({error:"The action board could not load all sources. No partial results are shown. Retry or open the individual operational tools."},{status:503,headers});
 return NextResponse.json(result.data,{headers});}catch{return NextResponse.json({error:"The action board could not load all sources. No partial results are shown. Retry or open the individual operational tools."},{status:503,headers});}
}
