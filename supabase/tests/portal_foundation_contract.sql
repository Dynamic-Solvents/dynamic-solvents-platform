-- Run after applying migrations to a disposable local Supabase database.
-- The script raises on contract regressions and rolls back all test data.
begin;

do $$
declare
  expected_table text;
  rls_enabled boolean;
begin
  foreach expected_table in array array[
    'organizations', 'organization_memberships', 'locations', 'escalation_policies',
    'source_documents', 'inbox_events', 'operations_jobs', 'operations_movements', 'operations_stops',
    'deadline_clocks', 'operational_tasks', 'alerts', 'notification_outbox', 'notification_attempts', 'audit_events',
    'client_organizations', 'client_memberships', 'client_invitations',
    'client_document_shares', 'driver_contacts', 'movement_access'
  ] loop
    select c.relrowsecurity into rls_enabled
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = expected_table;

    if coalesce(rls_enabled, false) is not true then
      raise exception 'RLS is not enabled for public.%', expected_table;
    end if;
  end loop;
end $$;

do $$
declare
  membership_fk_present boolean;
  document_scope text;
  document_policy text;
begin
  select exists (
    select 1
    from pg_constraint constraint_row
    where constraint_row.conrelid = 'public.client_memberships'::regclass
      and constraint_row.contype = 'f'
      and constraint_row.confrelid = 'public.client_organizations'::regclass
  ) into membership_fk_present;

  if not membership_fk_present then
    raise exception 'Client memberships are not constrained to client organizations';
  end if;

  select qual into document_policy
  from pg_policies
  where schemaname = 'public'
    and tablename = 'client_document_shares'
    and policyname = 'client_document_shares_member_read';

  select pg_get_functiondef('private.can_read_client_document_share(uuid,uuid)'::regprocedure) into document_scope;
  if document_policy is null
     or document_policy not like '%revoked_at IS NULL%'
     or document_policy not like '%can_read_client_document_share%'
     or document_scope not like '%scan_status%clean%'
     or document_scope not like '%status%verified%' then
    raise exception 'Client document shares are not restricted to active, clean, verified grants';
  end if;

  if has_table_privilege('authenticated', 'public.client_invitations', 'select')
     or has_table_privilege('authenticated', 'public.client_invitations', 'insert')
     or has_table_privilege('authenticated', 'public.driver_contacts', 'select')
     or has_table_privilege('authenticated', 'public.movement_access', 'select') then
    raise exception 'Server-only invitation or driver tables are client accessible';
  end if;
end $$;

do $$
begin
  if exists(select from unnest(array['shipments','work_orders','equipment','milestones',
      'shipment_client_access','client_shipment_summaries','driver_assignments','driver_access_tokens',
      'driver_assignment_tokens']) as old(name)
      where to_regclass('public.'||old.name) is not null) then
    raise exception 'Retired shipment or driver tables still exist';
  end if;

  if has_table_privilege('authenticated', 'public.notification_outbox', 'select') then
    raise exception 'Internal delivery/token tables are client-readable';
  end if;
end $$;

do $$
declare
  acknowledgement_constraint text;
  storage_read_qual text;
begin
  select pg_get_constraintdef(constraint_row.oid)
    into acknowledgement_constraint
  from pg_constraint constraint_row
  where constraint_row.conrelid = 'public.escalation_policies'::regclass
    and constraint_row.conname like '%acknowledgement_minutes%';

  if acknowledgement_constraint is null
     or acknowledgement_constraint not like '%acknowledgement_minutes = 15%' then
    raise exception 'Critical acknowledgement window is not fixed at fifteen minutes';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname in ('shipment_objects_driver_insert', 'shipment_objects_owner_read')
  ) then
    raise exception 'Direct driver storage policies must not exist';
  end if;

  select qual into storage_read_qual
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname = 'shipment_objects_staff_read';

  if storage_read_qual is null
     or storage_read_qual not like '%source_documents%'
     or storage_read_qual not like '%status = ''verified''%'
     or storage_read_qual not like '%scan_status = ''clean''%'
     or storage_read_qual not like '%completion_evidence_document_id%'
     or storage_read_qual not like '%deadline_clocks%' then
    raise exception 'Staff storage reads are not limited to verified evidence documents';
  end if;
end $$;

do $$
declare
  org_id uuid := gen_random_uuid();
  document_id uuid := gen_random_uuid();
  unsafe_verification_blocked boolean := false;
begin
  insert into public.organizations (id, name, slug)
  values (org_id, 'Scan Gate Test', 'scan-gate-' || replace(org_id::text, '-', ''));

  begin
    insert into public.source_documents (
      id, organization_id, source, status, idempotency_key, storage_path,
      original_filename, mime_type, size_bytes, sha256_hex, verified_at,
      verified_by_membership_id
    ) values (
      document_id, org_id, 'manual', 'verified', 'scan-gate-' || document_id::text,
      'quarantine/' || document_id::text, 'evidence.pdf', 'application/pdf', 1,
      repeat('0', 64), now(), gen_random_uuid()
    );
  exception when check_violation then
    unsafe_verification_blocked := true;
  end;

  if not unsafe_verification_blocked then
    raise exception 'A document reached verified without a clean scan';
  end if;
end $$;

do $$
declare
  org_id uuid := gen_random_uuid();
  audit_id bigint;
  mutation_blocked boolean := false;
begin
  insert into public.organizations (id, name, slug)
  values (org_id, 'Contract Test', 'contract-test-' || replace(org_id::text, '-', ''));

  insert into public.audit_events (organization_id, event_type, entity_type, metadata)
  values (org_id, 'test.created', 'test', '{}'::jsonb)
  returning id into audit_id;

  begin
    update public.audit_events set event_type = 'test.changed' where id = audit_id;
  exception when sqlstate '55000' then
    mutation_blocked := true;
  end;

  if not mutation_blocked then
    raise exception 'Audit event update was not blocked';
  end if;
end $$;

-- WP-3C readiness, stale versions, closure and audit use the canonical
-- operations model; model-consolidation.test.ts and phase6-operations.test.ts
-- exercise those commands with explicit before/after transaction fixtures.
rollback;
