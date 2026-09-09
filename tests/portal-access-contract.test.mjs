import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migrationUrl = new URL("../supabase/migrations/202609070001_external_access_foundation.sql", import.meta.url);

test("client access uses a separate organization boundary and safe projections", async () => {
  const sql = await readFile(migrationUrl, "utf8");

  assert.match(sql, /create table public\.client_organizations/i);
  assert.match(sql, /create table public\.client_memberships/i);
  assert.match(sql, /foreign key \(operator_organization_id, client_organization_id\)\s+references public\.client_organizations/i);
  assert.match(sql, /create table public\.shipment_client_access/i);
  assert.match(sql, /create table public\.client_shipment_summaries/i);
  assert.match(sql, /create table public\.client_document_shares/i);
  assert.match(sql, /has_active_client_membership/i);
  assert.match(sql, /access_grant\.revoked_at is null/i);
  assert.match(sql, /foreign key \(operator_organization_id, shipment_client_access_id, client_organization_id\)/i);
  assert.doesNotMatch(sql, /alter type public\.portal_role[^;]+client/is);
  assert.doesNotMatch(sql, /grant select on public\.shipments[^;]+authenticated/is);
});

test("passwordless invitations store entitlement but no bearer token", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  const invitationTable = sql.match(/create table public\.client_invitations[\s\S]+?\n\);/i)?.[0] ?? "";

  assert.match(invitationTable, /create table public\.client_invitations/i);
  assert.match(invitationTable, /canonical_email/i);
  assert.match(invitationTable, /expires_at/i);
  assert.match(invitationTable, /idempotency_key/i);
  assert.doesNotMatch(invitationTable, /invite_token|token_hash/i);
});

test("phone-only drivers are separated from staff identities", async () => {
  const sql = await readFile(migrationUrl, "utf8");

  assert.match(sql, /create table public\.driver_contacts/i);
  assert.match(sql, /create table public\.driver_assignments/i);
  assert.match(sql, /phone_e164/i);
  assert.match(sql, /whatsapp_consent_at/i);
  assert.match(sql, /token_hash/i);
  assert.match(sql, /public\.driver_contacts, public\.driver_assignments/i);
});
