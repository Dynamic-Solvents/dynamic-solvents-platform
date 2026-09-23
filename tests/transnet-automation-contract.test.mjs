import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migrationUrl = new URL(
  "../supabase/migrations/202609110001_external_event_automation_foundation.sql",
  import.meta.url,
);
const sql = await readFile(migrationUrl, "utf8");

test("keeps external events append-only and provider-neutral", () => {
  assert.match(sql, /create table public\.external_events/i);
  assert.match(sql, /external_events_append_only[\s\S]*private\.reject_mutation/i);
  assert.match(sql, /No Transnet-specific adapter or undocumented interface is assumed/i);
});

test("keeps database event vocabulary aligned with the canonical TypeScript contract", () => {
  assert.match(sql, /create type public\.external_event_change_kind as enum \('original', 'amendment', 'correction', 'cancellation', 'reversal'\)/i);
  assert.match(sql, /create type public\.external_event_match_method as enum \('unmatched', 'container_terminal_booking', 'container_terminal_bill_of_lading', 'container_terminal_time_window', 'manual_verified'\)/i);
  assert.match(sql, /create type public\.reconciliation_status as enum \('pending', 'applied', 'duplicate', 'conflict', 'stale', 'rejected'\)/i);
  assert.match(sql, /source_channel in \('api', 'edi', 'sftp', 'scheduled_report', 'mailbox', 'email', 'portal_export', 'portal_automation', 'manual_verification', 'ocr', 'ais_feed'\)/i);
  assert.match(sql, /check \(\(change_kind = 'original'\) = \(superseded_event_id is null\)\)/i);
});

test("keeps readiness service-only and direct status updates fail-closed", () => {
  assert.match(sql, /security definer[\s\S]*set search_path = ''/i);
  assert.match(sql, /revoke all on function public\.mark_shipment_ready[\s\S]*from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.mark_shipment_ready[\s\S]*to service_role/i);
  assert.match(sql, /ready_for_action requires the privileged transactional command/i);
  assert.match(sql, /shipment_row\.status <> 'awaiting_prerequisites'/i);
});

test("creates readiness artifacts atomically with fixed acknowledgement timing", () => {
  assert.match(sql, /insert into public\.operational_tasks/i);
  assert.match(sql, /insert into public\.alerts/i);
  assert.match(sql, /now\(\) \+ interval '15 minutes'/i);
  assert.match(sql, /insert into public\.notification_outbox/i);
  assert.match(sql, /insert into public\.audit_events/i);
});

test("protects integration tables with RLS and restricted grants", () => {
  for (const tableName of [
    "external_events",
    "adapter_sync_states",
    "adapter_sync_runs",
    "reconciliation_exceptions",
  ]) {
    assert.match(sql, new RegExp(`alter table public\\.${tableName} enable row level security`, "i"));
  }
  assert.match(sql, /revoke all on public\.external_events[\s\S]*from anon, authenticated/i);
});
