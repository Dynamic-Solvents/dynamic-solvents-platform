import { NextResponse } from "next/server";
import { requirePortalAdmin } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { projectClientMemberAccess, type ClientInvitationAccessEvidence } from "../../../../lib/operations/client-workflow";
import { invitationStatus, mergePeoplePages, peopleQuery, type PeopleRow } from "../../../../lib/profile/people";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({error:"Administrator verification required."},{status:403,headers});
  let input;
  try { input = peopleQuery(new URL(request.url).searchParams); } catch (error) { return NextResponse.json({error:(error as Error).message},{status:400,headers}); }
  const admin = createSupabaseAdminClient();
  const org = actor.membership.organization_id;
  const { view, cursor, companyId } = input;
  const q = input.q.replaceAll("_", "\\_");
  // Every query is bounded and scoped before any administrative identity lookup.
  const boundary = cursor ? `created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})` : "";
  try {
    const pages: PeopleRow[][] = [];
    if (view === "invitations") {
      let staff = admin.from("staff_invitations").select("id,canonical_email,requested_role,status,expires_at,created_at").eq("organization_id",org).in("requested_role",["administrator","director","coordinator","driver"]);
      let clients = admin.from("client_invitations").select("id,canonical_email,requested_role,status,expires_at,created_at,client_organization_id,client_organizations!inner(display_name)").eq("operator_organization_id",org);
      if (q) { staff=staff.ilike("canonical_email",`%${q}%`); clients=clients.ilike("canonical_email",`%${q}%`); }
      if (companyId) clients=clients.eq("client_organization_id",companyId);
      if (boundary) { staff=staff.or(boundary); clients=clients.or(boundary); }
      const [s,c]=await Promise.all([companyId ? Promise.resolve({data:[],error:null}) : staff.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26),clients.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26)]);
      if(s.error||c.error) throw new Error();
      pages.push((s.data??[]).map(r=>({id:r.id,name:r.canonical_email,email:r.canonical_email,role:r.requested_role,company:"Dynamic Solvents",status:invitationStatus(r.status,r.expires_at,Date.now()),createdAt:r.created_at,href:r.requested_role==="driver"?"/assignments/manage":"/operations/overview#staff-access"})));
      pages.push((c.data??[]).map(r=>({id:r.id,name:r.canonical_email,email:r.canonical_email,role:"client",company:(Array.isArray(r.client_organizations)?r.client_organizations[0]:r.client_organizations)?.display_name??"Client company",companyId:r.client_organization_id,status:invitationStatus(r.status,r.expires_at,Date.now()),createdAt:r.created_at,href:"/operations/tools#client-accounts"})));
    } else if(view==="staff"||view==="drivers") {
      let query=admin.from("organization_memberships").select("id,user_id,display_name,role,is_active,created_at").eq("organization_id",org).in("role",view==="drivers"?["driver"]:["administrator","director","coordinator"]);
      if(q)query=query.ilike("display_name",`%${q}%`); if(boundary)query=query.or(boundary);
      const result=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26); if(result.error)throw new Error();
      pages.push(await Promise.all((result.data??[]).map(async r=>{ const user=await admin.auth.admin.getUserById(r.user_id); if(user.error)throw new Error();return {id:r.id,name:r.display_name,email:user.data.user?.email??"",role:r.role,company:"Dynamic Solvents",status:r.is_active?"active":"inactive",createdAt:r.created_at,href:view==="drivers"?"/assignments/manage":"/operations/overview#staff-access"}; })));
    } else if(view==="clients") {
      let query=admin.from("client_memberships").select("id,user_id,is_active,created_at,client_organization_id,client_organizations!inner(display_name,is_active)").eq("operator_organization_id",org);
      if(companyId)query=query.eq("client_organization_id",companyId); if(q)query=query.ilike("client_organizations.display_name",`%${q}%`); if(boundary)query=query.or(boundary);
      const result=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26); if(result.error)throw new Error();
      pages.push(await Promise.all((result.data??[]).map(async r=>{const user=await admin.auth.admin.getUserById(r.user_id);if(user.error)throw new Error();const company=Array.isArray(r.client_organizations)?r.client_organizations[0]:r.client_organizations;
        const delivery=await admin.from("client_invitation_delivery").select("organization_id,client_organization_id,invited_user_id,client_invitations(operator_organization_id,client_organization_id,status,accepted_user_id,expires_at)").eq("organization_id",org).eq("client_organization_id",r.client_organization_id).eq("invited_user_id",r.user_id).order("created_at",{ascending:false}).limit(1).maybeSingle();
        if(delivery.error)throw new Error();
        const nested=delivery.data&&(Array.isArray(delivery.data.client_invitations)?delivery.data.client_invitations[0]??null:delivery.data.client_invitations);
        const access=projectClientMemberAccess(org,r.client_organization_id,r.user_id,delivery.data?{...delivery.data,invitation:nested} as ClientInvitationAccessEvidence:null,Date.now());
        return {id:r.id,name:user.data.user?.email??"Client member",email:user.data.user?.email??"",role:"client",company:company?.display_name??"Client company",companyId:r.client_organization_id,status:!r.is_active||!company?.is_active?"inactive":access,createdAt:r.created_at,href:"/operations/tools#client-accounts"};})));
    } else if(view==="companies") {
      let query=admin.from("client_organizations").select("id,display_name,is_active,created_at").eq("operator_organization_id",org);
      if(q)query=query.ilike("display_name",`%${q}%`); if(companyId)query=query.eq("id",companyId);if(boundary)query=query.or(boundary);
      const result=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26);if(result.error)throw new Error();
      pages.push((result.data??[]).map(r=>({id:r.id,name:r.display_name,email:"",role:"Client company",company:r.display_name,companyId:r.id,status:r.is_active?"active":"inactive",createdAt:r.created_at,href:"/operations/tools#client-accounts"})));
    } else {
      let query=admin.from("operations_partners").select("id,name,contact_name,contact_email,active,verified_at,created_at").eq("organization_id",org);
      if(input.review)query=query.eq("active",true).is("verified_at",null);
      if(q)query=query.ilike("name",`%${q}%`);if(boundary)query=query.or(boundary);
      const result=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(26);if(result.error)throw new Error();
      pages.push((result.data??[]).map(r=>({id:r.id,name:r.contact_name,email:r.contact_email,role:"Partner contact · no account",company:r.name,status:!r.active?"inactive":r.verified_at?"verified":"needs verification",createdAt:r.created_at,href:"/operations/partners"})));
    }
    const result = mergePeoplePages(pages);
    if (view === "invitations") {
      result.items = await Promise.all(result.items.map(async row => {
        let query = admin.from(row.role === "client" ? "client_invitation_delivery" : "staff_invitation_delivery")
          .select("delivery_status,created_at,accepted_at").eq("organization_id", org).eq("canonical_email", row.email);
        if (row.role === "client") query = query.eq("invitation_id", row.id).eq("client_organization_id", row.companyId!);
        else query = query.eq("requested_role", row.role);
        const delivery = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
        if (delivery.error) throw new Error();
        return delivery.data ? {...row, deliveryStatus: delivery.data.delivery_status, deliveryQueuedAt: delivery.data.created_at, providerAcceptedAt: delivery.data.accepted_at} : row;
      }));
    }
    return NextResponse.json(result,{headers});
  }catch{return NextResponse.json({error:"Directory unavailable. Retry without making access changes."},{status:503,headers});}
}
