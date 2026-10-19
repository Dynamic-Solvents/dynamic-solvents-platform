import assert from "node:assert/strict";
import test from "node:test";
import { availableClientRequests, isClientMutationReceipt, isClientRequestReceipt, projectClientHandoverDocuments, projectClientMemberAccess, type ClientDocumentLink, type ClientInvitationAccessEvidence, type ClientRequestOption } from "../lib/operations/client-workflow";

const organizationId = "11111111-1111-4111-8111-111111111111";
const jobId = "22222222-2222-4222-8222-222222222222";
const documentId = "33333333-3333-4333-8333-333333333333";
const otherId = "44444444-4444-4444-8444-444444444444";
const link: ClientDocumentLink = { organization_id: organizationId, job_id: jobId,
  source_documents: { id: documentId, organization_id: organizationId, original_filename: "release.pdf", status: "verified", scan_status: "clean", verified_at: "2026-10-06T12:00:00Z" } };

test("membership flags cannot mark a pending, expired, revoked or mismatched invitation as portal access", () => {
  const now = Date.parse("2026-10-06T12:00:00Z");
  const latest: ClientInvitationAccessEvidence = { organization_id: organizationId, client_organization_id: jobId, invited_user_id: documentId,
    invitation: { operator_organization_id: organizationId, client_organization_id: jobId, status: "pending", accepted_user_id: null, expires_at: "2026-10-06T13:00:00Z" } };
  const access = (value: ClientInvitationAccessEvidence | null) => projectClientMemberAccess(organizationId, jobId, documentId, value, now);
  assert.equal(access(null), "active");
  assert.equal(access(latest), "pending_setup");
  assert.equal(access({ ...latest, invitation: { ...latest.invitation!, status: "accepted", accepted_user_id: documentId } }), "active");
  for (const invitation of [null, { ...latest.invitation!, status: "revoked" }, { ...latest.invitation!, status: "expired" },
    { ...latest.invitation!, expires_at: "2026-10-06T11:00:00Z" }, { ...latest.invitation!, expires_at: "invalid" },
    { ...latest.invitation!, status: "accepted", accepted_user_id: otherId }, { ...latest.invitation!, operator_organization_id: otherId }])
    assert.equal(access({ ...latest, invitation }), "unavailable");
  assert.equal(access({ ...latest, client_organization_id: otherId }), "unavailable");
  assert.equal(access({ ...latest, invited_user_id: otherId }), "unavailable");
});

test("handover candidates require both scoped organizations, the exact linked job, clean scan and staff verification", () => {
  const variants: ClientDocumentLink[] = [
    link, { ...link, organization_id: otherId }, { ...link, job_id: otherId },
    { ...link, source_documents: { ...link.source_documents!, organization_id: otherId } },
    { ...link, source_documents: { ...link.source_documents!, status: "needs_review" } },
    { ...link, source_documents: { ...link.source_documents!, scan_status: "quarantined" } },
    { ...link, source_documents: { ...link.source_documents!, scan_status: "rejected" } },
    { ...link, source_documents: null },
  ];
  assert.deepEqual(projectClientHandoverDocuments(variants, organizationId, [jobId]), [
    { id: documentId, job_id: jobId, original_filename: "release.pdf", verified_at: "2026-10-06T12:00:00Z" },
  ]);
  assert.deepEqual(projectClientHandoverDocuments([link], organizationId, []), []);
});

test("handover projection omits storage locations, extraction, private labels and internal metadata", () => {
  const withPrivateFields = { ...link, source_documents: { ...link.source_documents!, storage_path: "private/path", extraction_payload: { internalRate: 9900 }, raw_labels: { confidential: true } } };
  const projected = projectClientHandoverDocuments([withPrivateFields], organizationId, [jobId])[0];
  assert.deepEqual(Object.keys(projected).sort(), ["id", "job_id", "original_filename", "verified_at"]);
});

test("request acceptance options belong to the selected client and remain unaccepted", () => {
  const request: ClientRequestOption = { id: documentId, client_organization_id: organizationId, reference: "PO-1", details: "Cargo details", status: "submitted", job_id: null, created_at: "2026-10-06T12:00:00Z" };
  const requests = [request, { ...request, id: jobId, status: "under_review" }, { ...request, id: otherId, client_organization_id: otherId },
    { ...request, status: "accepted" }, { ...request, status: "declined" }];
  assert.deepEqual(availableClientRequests(requests, organizationId).map(item => item.id), [documentId, jobId]);
});

test("publication receipts distinguish a confirmed command from an ambiguous successful HTTP response", () => {
  assert.equal(isClientMutationReceipt("publication", { id: documentId, replayed: false }), true);
  assert.equal(isClientMutationReceipt("publication", { id: documentId, replayed: true }), true);
  for (const value of [null, {}, [], { id: documentId }, { id: "invalid", replayed: false }, { error: "Unavailable", id: documentId, replayed: true }])
    assert.equal(isClientMutationReceipt("publication", value), false);
});

test("invitation receipts confirm queued delivery separately from active or pending access", () => {
  for (const status of ["active", "pending"]) assert.equal(isClientMutationReceipt("invitation", { invited: true, id: documentId, status, deliveryStatus: "queued", replayed: false }), true);
  for (const value of [{ invited: true }, { invited: true, id: documentId, status: "pending", deliveryStatus: "sent", replayed: false },
    { invited: true, id: documentId, status: "unknown", deliveryStatus: "queued", replayed: false },
    { invited: true, status: "pending", deliveryStatus: "queued", replayed: false }])
    assert.equal(isClientMutationReceipt("invitation", value), false);
});

test("organization and revoke actions require matching durable resource receipts before clearing an attempt", () => {
  assert.equal(isClientMutationReceipt("organization", { id:organizationId,replayed:false,client: { id: organizationId, display_name: "Client A" } }), true);
  assert.equal(isClientMutationReceipt("organization", { client: {} }), false);
  assert.equal(isClientMutationReceipt("revocation", { revoked: true,id:organizationId,replayed:true }), true);
  assert.equal(isClientMutationReceipt("revocation", {}), false);
  assert.equal(isClientMutationReceipt("revocation", {revoked:true}), false);
  assert.equal(isClientMutationReceipt("organization", {client:{id:organizationId,display_name:"Client A"}}), false);
  assert.equal(isClientMutationReceipt("organization", {id:otherId,replayed:true,client:{id:organizationId,display_name:"Client A"}}), false);
});

test("client request receipts require the durable replay marker and a named valid request", () => {
  const request = { id: documentId, reference: "PO-1", status: "submitted" };
  assert.equal(isClientRequestReceipt({ request, replayed: false }), true);
  assert.equal(isClientRequestReceipt({ request, replayed: true }), true);
  for (const value of [{ request }, { request: { ...request, id: "not-a-uuid" }, replayed: false }, {}, { error: "Unavailable", request, replayed: true }])
    assert.equal(isClientRequestReceipt(value), false);
});
