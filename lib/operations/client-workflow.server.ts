import { createSupabaseAdminClient } from "../supabase/admin";
import { projectClientHandoverDocuments, projectClientMemberAccess, type ClientDocumentLink, type ClientInvitationAccessEvidence, type ClientMemberAccess, type ClientWorkflowData } from "./client-workflow";

export async function loadStaffClientWorkflow(organizationId: string, canManageAccounts: boolean, jobId?: string): Promise<ClientWorkflowData> {
  const admin = createSupabaseAdminClient();
  let jobsQuery = admin.from("operations_jobs").select("id,job_number,client_name,status,client_organization_id", { count: "exact" })
    .eq("organization_id", organizationId).neq("status", "draft").order("updated_at", { ascending: false }).limit(100);
  let sharesQuery = admin.from("client_document_shares").select("id,job_id,client_organization_id,document_id,display_name,shared_at", { count: "exact" })
    .eq("operator_organization_id", organizationId).is("revoked_at", null).order("shared_at", { ascending: false }).limit(200);
  if (jobId) { jobsQuery = jobsQuery.eq("id", jobId); sharesQuery = sharesQuery.eq("job_id", jobId); }
  const [clients, requests, jobs, members, shares, invitations] = await Promise.all([
    admin.from("client_organizations").select("id,display_name", { count: "exact" }).eq("operator_organization_id", organizationId)
      .eq("is_active", true).order("display_name").limit(200),
    admin.from("client_requests").select("id,client_organization_id,reference,details,status,job_id,created_at", { count: "exact" })
      .eq("operator_organization_id", organizationId).order("created_at", { ascending: false }).limit(100),
    jobsQuery,
    admin.from("client_memberships").select("id,user_id,client_organization_id,role,client_organizations!inner(is_active)", { count: "exact" })
      .eq("operator_organization_id", organizationId).eq("is_active", true).is("revoked_at", null).eq("client_organizations.is_active", true).limit(100),
    sharesQuery,
    canManageAccounts ? admin.from("client_invitations").select("id,client_organization_id,canonical_email,requested_role,status,expires_at", { count: "exact" })
      .eq("operator_organization_id", organizationId).eq("status", "pending").order("created_at", { ascending: false }).limit(100)
      : Promise.resolve({ data: [], count: 0, error: null }),
  ]);
  if ([clients, requests, jobs, members, shares, invitations].some(result => result.error)) throw new Error("Client data unavailable.");
  const jobIds = (jobs.data ?? []).map(job => job.id);
  const userIds = [...new Set((members.data ?? []).map(member => member.user_id))];
  const [documents, profiles] = await Promise.all([
    jobIds.length ? admin.from("operations_job_documents")
      .select("organization_id,job_id,source_documents!inner(id,organization_id,original_filename,status,scan_status,verified_at)", { count: "exact" })
      .eq("organization_id", organizationId).in("job_id", jobIds)
      .eq("source_documents.organization_id", organizationId).eq("source_documents.status", "verified").eq("source_documents.scan_status", "clean").limit(300)
      : Promise.resolve({ data: [], count: 0, error: null }),
    userIds.length ? admin.from("user_profiles").select("user_id,full_name").in("user_id", userIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (documents.error || profiles.error) throw new Error("Client evidence unavailable.");
  const names = new Map((profiles.data ?? []).map(profile => [profile.user_id, profile.full_name]));
  const access = new Map<string, ClientMemberAccess>();
  const scopedMembers = members.data ?? [];
  const now = Date.now();
  // Read the indexed latest invitation per membership, rather than inferring access
  // from an active entitlement flag or from a truncated invitation history.
  for (let offset = 0; offset < scopedMembers.length; offset += 8) {
    const states = await Promise.all(scopedMembers.slice(offset, offset + 8).map(async member => {
      const { data: delivery, error } = await admin.from("client_invitation_delivery")
        .select("organization_id,client_organization_id,invited_user_id,client_invitations(operator_organization_id,client_organization_id,status,accepted_user_id,expires_at)")
        .eq("organization_id", organizationId).eq("client_organization_id", member.client_organization_id)
        .eq("invited_user_id", member.user_id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw new Error("Client access status unavailable.");
      const invitation = delivery && (Array.isArray(delivery.client_invitations) ? delivery.client_invitations[0] ?? null : delivery.client_invitations);
      const evidence = delivery ? { organization_id: delivery.organization_id, client_organization_id: delivery.client_organization_id,
        invited_user_id: delivery.invited_user_id, invitation } as ClientInvitationAccessEvidence : null;
      return [member.id, projectClientMemberAccess(organizationId, member.client_organization_id, member.user_id, evidence, now)] as const;
    }));
    for (const [memberId, status] of states) access.set(memberId, status);
  }
  const missingNames = userIds.filter(userId => !names.has(userId));
  // Auth identities are read only for users belonging to the scoped active memberships.
  for (let offset = 0; offset < missingNames.length; offset += 8) {
    const identities = await Promise.all(missingNames.slice(offset, offset + 8).map(async userId => {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error || !data.user) throw new Error("Client member details unavailable.");
      return [userId, data.user.email || "Client member"] as const;
    }));
    for (const [userId, name] of identities) names.set(userId, name);
  }
  const links = (documents.data ?? []).map(link => ({
    organization_id: link.organization_id, job_id: link.job_id,
    source_documents: Array.isArray(link.source_documents) ? link.source_documents[0] ?? null : link.source_documents,
  })) as ClientDocumentLink[];
  return {
    clients: clients.data ?? [], requests: requests.data ?? [], jobs: jobs.data ?? [],
    documents: projectClientHandoverDocuments(links, organizationId, jobIds),
    members: scopedMembers.map(member => ({ id: member.id, client_organization_id: member.client_organization_id, role: member.role, display_name: names.get(member.user_id) ?? "Client member", access_status: access.get(member.id) ?? "unavailable" })),
    shares: shares.data ?? [], invitations: (invitations.data ?? []).map(invitation => ({ ...invitation, status: Date.parse(invitation.expires_at) <= Date.now() ? "expired" : invitation.status })),
    totals: { clients: clients.count ?? 0, requests: requests.count ?? 0, jobs: jobs.count ?? 0, members: members.count ?? 0, shares: shares.count ?? 0, invitations: invitations.count ?? 0, documents: documents.count ?? 0 },
  };
}
