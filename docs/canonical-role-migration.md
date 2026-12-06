# Canonical workspace access migration

The five product roles are Administrator, Director, Coordinator, Driver and Client.
Only Administrators grant or revoke platform accounts. Only Directors decide
outsourcing proposals. Account provisioning and movement assignment are separate
permissions; Coordinators may link an existing Driver account to an execution task.

Apply `20261017120000_canonical_director_role.sql` and commit it before applying
`20261017120100_canonical_workspace_access.sql`. The former adds an enum value;
PostgreSQL must commit an added enum value before subsequent statements use it.
The Supabase CLI was unavailable in the execution environment, so these timestamped
files were authored directly. They have not been applied to a hosted database.

The second migration explicitly replaces existing authorization-bearing functions
and read policies. Their locking, organization scopes, publication/MFA checks,
audit writes and replay behavior are retained. It also preserves the later
`is_current_enquiry_cover` policy fix, avoiding a direct authenticated read of the
service-only triage configuration table.

There is no automatic role mapping. Unexpected active legacy memberships or
pending legacy staff invitations abort the migration for roster review. Inactive
historical identities and audit events retain their original role values. The
active-membership constraint prevents those historical roles from being revived.
New staff grants accept Administrator, Director and Coordinator; external account
grants accept Driver only. Partner records and scoped task links are not a sixth
platform role.

Client membership remains company-scoped and separate from operator memberships.
New client invitations use the existing `viewer` storage value, presented as the
single Client product role. Existing `client_admin` data is not relabelled or given
new authority; neither client storage value grants account administration. Both
reservation and finalization reject new `client_admin` grants.

The canonical direct-assignment boundary remains in place:
`issue_movement_access` rejects every assignment type except an internal Driver.
This includes Administrator and Director requests: a role alone cannot substitute
for an approved, accepted appointment revision. The application execution endpoint
also rejects subcontractor assignment. The later offer lifecycle supplies a separate command that verifies the complete
approved/accepted appointment, readiness and execution state.

Verification: focused TypeScript policy/parser tests and PGlite run current access
migrations over a representative Supabase platform schema. PGlite covers
Administrator-only grants, Director AAL2, organization boundaries, preservation of
the last Administrator, rejection of unapproved partner execution, valid internal
Driver assignment, stable submission retries and conflicts, Client role selection,
and legacy preflight/archival behavior. Hosted Auth, Storage, queues and real
PostgreSQL concurrent sessions are not verified by these tests.

The historical chain has an existing duplicate declaration of
`enquiries.payload_fingerprint` in `202609110003_enquiries.sql` and
`20260924000300_enquiry_lifecycle.sql`. The isolated fixture reconciles that one
historical declaration with `IF NOT EXISTS`; it executes both new migrations
unchanged. Historical migration files remain untouched. A fresh database reset
needs that historical baseline discrepancy handled separately.
