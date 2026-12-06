export type ClientOrganizationOption = { id: string; display_name: string };
export type ClientRequestOption = { id: string; client_organization_id: string; reference: string; details: string; status: string; job_id: string | null; created_at: string };
export type ClientJobOption = { id: string; job_number: string; client_name: string; status: string; client_organization_id: string | null };
export type ClientDocumentOption = { id: string; job_id: string; original_filename: string; verified_at: string | null };
export type ClientMemberAccess = "active" | "pending_setup" | "unavailable";
export type ClientMemberOption = { id: string; client_organization_id: string; display_name: string; role: string; access_status: ClientMemberAccess };
export type ClientShareOption = { id: string; job_id: string; client_organization_id: string; document_id: string; display_name: string; shared_at: string };
export type ClientInvitationOption = { id: string; client_organization_id: string; canonical_email: string; requested_role: string; status: string; expires_at: string };
export type ClientWorkflowData = {
  clients: ClientOrganizationOption[]; requests: ClientRequestOption[]; jobs: ClientJobOption[];
  documents: ClientDocumentOption[]; members: ClientMemberOption[]; shares: ClientShareOption[]; invitations: ClientInvitationOption[];
  totals: { clients: number; requests: number; jobs: number; members: number; shares: number; invitations: number; documents: number };
};

export type ClientDocumentLink = {
  organization_id: string; job_id: string;
  source_documents: { id: string; organization_id: string; original_filename: string; status: string; scan_status: string; verified_at: string | null } | null;
};

export type ClientInvitationAccessEvidence = {
  organization_id: string; client_organization_id: string; invited_user_id: string;
  invitation: { operator_organization_id: string; client_organization_id: string; status: string; accepted_user_id: string | null; expires_at: string } | null;
};

/** An entitlement flag alone does not confirm that a newly invited member can enter the portal. */
export function projectClientMemberAccess(organizationId: string, clientId: string, userId: string, latest: ClientInvitationAccessEvidence | null, now: number): ClientMemberAccess {
  // Existing memberships without invitation tracking retain their established access.
  if (!latest) return "active";
  const invitation = latest.invitation;
  if (latest.organization_id !== organizationId || latest.client_organization_id !== clientId || latest.invited_user_id !== userId
    || !invitation || invitation.operator_organization_id !== organizationId || invitation.client_organization_id !== clientId) return "unavailable";
  if (invitation.status === "accepted" && invitation.accepted_user_id === userId) return "active";
  if (invitation.status === "pending" && Date.parse(invitation.expires_at) > now) return "pending_setup";
  return "unavailable";
}

export function clientMemberAccessLabel(value: ClientMemberAccess) {
  return value === "active" ? "Portal access active" : value === "pending_setup" ? "Awaiting account setup" : "Invitation unavailable";
}

/** Only named, clean, verified files explicitly linked to one of the scoped jobs are share candidates. */
export function projectClientHandoverDocuments(links: readonly ClientDocumentLink[], organizationId: string, jobIds: readonly string[]): ClientDocumentOption[] {
  const allowedJobs = new Set(jobIds);
  return links.flatMap(link => {
    const document = link.source_documents;
    return link.organization_id === organizationId && allowedJobs.has(link.job_id) && document?.organization_id === organizationId
      && document.status === "verified" && document.scan_status === "clean"
      ? [{ id: document.id, job_id: link.job_id, original_filename: document.original_filename, verified_at: document.verified_at }] : [];
  });
}
export function clientStatusLabel(value: string) {
  const labels: Record<string, string> = { submitted: "Submitted", under_review: "Under review", accepted: "Accepted", declined: "Declined", pending: "Pending acceptance", expired: "Expired", planned: "Planned", ready: "Ready", dispatched: "Dispatched", partially_completed: "Partially completed", completed: "Completed", closed: "Closed", cancelled: "Cancelled" };
  return labels[value] ?? value.replaceAll("_", " ");
}

export function availableClientRequests(requests: readonly ClientRequestOption[], clientId: string) {
  return requests.filter(request => request.client_organization_id === clientId && ["submitted", "under_review"].includes(request.status));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isClientMutationReceipt(kind: "publication" | "invitation" | "organization" | "revocation", value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  if (result.error) return false;
  if (kind === "publication") return typeof result.id === "string" && UUID.test(result.id) && typeof result.replayed === "boolean";
  if (kind === "invitation") return result.invited === true && typeof result.id === "string" && UUID.test(result.id) && ["active", "pending"].includes(String(result.status)) && result.deliveryStatus === "queued" && typeof result.replayed === "boolean";
  if (kind === "revocation") return result.revoked === true && typeof result.id === "string" && UUID.test(result.id) && typeof result.replayed === "boolean";
  const client = result.client && typeof result.client === "object" ? result.client as Record<string, unknown> : null;
  return Boolean(typeof result.id === "string" && UUID.test(result.id) && typeof result.replayed === "boolean" && client && result.id === client.id && typeof client.id === "string" && UUID.test(client.id) && typeof client.display_name === "string");
}

export function isClientRequestReceipt(value: unknown): value is { request: { id: string; reference: string; status: string }; replayed: boolean } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  const request = result.request && typeof result.request === "object" ? result.request as Record<string, unknown> : null;
  return Boolean(!result.error && typeof result.replayed === "boolean" && request && typeof request.id === "string" && UUID.test(request.id)
    && typeof request.reference === "string" && typeof request.status === "string");
}
