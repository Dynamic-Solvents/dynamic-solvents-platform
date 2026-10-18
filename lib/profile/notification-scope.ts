import { getStaffMembership } from "../supabase/auth";
import { createSupabaseServerClient } from "../supabase/server";
import { createSupabaseAdminClient } from "../supabase/admin";
import { getClientScope } from "../operations/client-portal";
export type NotificationKind="staff"|"client"|"driver";
export function notificationKind(value:unknown):NotificationKind|null {
 return value==="staff"||value==="client"||value==="driver"?value:null;
}
/** The caller selects a workspace, never a tenant/user ID. Privileged staff still require MFA. */
export async function notificationScope(kind:NotificationKind) {
 if(kind==="staff") {
  const actor=await getStaffMembership();
  return actor?{p_user:actor.userId,p_kind:kind,p_org:actor.membership.organization_id,p_client:null}:null;
 }
 if(kind==="client") {
  const scope=await getClientScope();
  return scope?{p_user:scope.userId,p_kind:kind,p_org:scope.operatorId,p_client:scope.clientId}:null;
 }
 const session=await createSupabaseServerClient();const {data:{user}}=await session.auth.getUser();if(!user)return null;
 const {data,error}=await createSupabaseAdminClient().from("organization_memberships").select("organization_id").eq("user_id",user.id).eq("is_active",true).eq("role","driver").limit(1).maybeSingle();
 return !error&&data?{p_user:user.id,p_kind:kind,p_org:data.organization_id,p_client:null}:null;
}
