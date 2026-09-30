-- Contract tests for the provider-neutral external-event foundation.
-- Run after applying all migrations to a disposable local Supabase database.
begin;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'external_events', 'adapter_sync_states', 'adapter_sync_runs',
    'reconciliation_exceptions'
  ] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = table_name and c.relrowsecurity
    ) then
      raise exception 'public.% must exist with RLS enabled', table_name;
    end if;

    if has_table_privilege('anon', format('public.%I', table_name), 'select')
       or has_table_privilege('authenticated', format('public.%I', table_name), 'insert')
       or has_table_privilege('authenticated', format('public.%I', table_name), 'update')
       or has_table_privilege('authenticated', format('public.%I', table_name), 'delete') then
      raise exception 'public.% has unsafe client grants', table_name;
    end if;
  end loop;

  if has_function_privilege('anon', 'public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid)', 'execute')
     or not has_function_privilege('service_role', 'public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid)', 'execute') then
    raise exception 'mark_shipment_ready must be service-role only';
  end if;
end $$;

do $$
declare
  org_id uuid := gen_random_uuid();
  event_id uuid;
  mutation_blocked boolean := false;
begin
  insert into public.organizations (id, name, slug)
  values (org_id, 'Event Contract', 'event-contract-' || replace(org_id::text, '-', ''));

  insert into public.external_events (
    organization_id, source_system, source_channel, provider_event_id,
    event_type, temporal_classification, effective_at, source_timezone,
    raw_payload_sha256_hex, parser_version, field_confidence,
    match_method, reconciliation_status
  ) values (
    org_id, 'transnet_tpt', 'scheduled_report', 'evt-1', 'container_discharged',
    'actual', now(), 'Africa/Johannesburg', repeat('a', 64), 'test-v1',
    '{"effective_at": 1}'::jsonb, 'unmatched', 'pending'
  ) returning id into event_id;

  begin
    update public.external_events set event_reason = 'changed' where id = event_id;
  exception when sqlstate '55000' then
    mutation_blocked := true;
  end;

  if not mutation_blocked then
    raise exception 'External events must be append-only';
  end if;

  begin
    insert into public.external_events (
      organization_id, source_system, source_channel, provider_event_id,
      event_type, temporal_classification, effective_at, source_timezone,
      raw_payload_sha256_hex, parser_version, field_confidence,
      match_method, reconciliation_status
    ) select organization_id, source_system, source_channel, provider_event_id,
      event_type, temporal_classification, effective_at, source_timezone,
      raw_payload_sha256_hex, parser_version, field_confidence,
      match_method, reconciliation_status
    from public.external_events where id = event_id;
    raise exception 'Duplicate provider event was accepted';
  exception when unique_violation then
    null;
  end;
end $$;

do $$
declare
  org_id uuid := gen_random_uuid();
  actor_user_id uuid := gen_random_uuid();
  primary_user_id uuid := gen_random_uuid();
  backup_user_id uuid := gen_random_uuid();
  actor_id uuid := gen_random_uuid();
  primary_id uuid := gen_random_uuid();
  backup_id uuid := gen_random_uuid();
  document_id uuid := gen_random_uuid();
  shipment_id uuid := gen_random_uuid();
  deadline_id uuid := gen_random_uuid();
  policy_id uuid := gen_random_uuid();
  request_id uuid := gen_random_uuid();
  result jsonb;
  direct_blocked boolean := false;
  stale_blocked boolean := false;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    (actor_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', actor_user_id || '@test.invalid', '', now(), now(), now()),
    (primary_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', primary_user_id || '@test.invalid', '', now(), now(), now()),
    (backup_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', backup_user_id || '@test.invalid', '', now(), now(), now());

  insert into public.organizations (id, name, slug)
  values (org_id, 'Ready Contract', 'ready-contract-' || replace(org_id::text, '-', ''));
  insert into public.organization_memberships (id, organization_id, user_id, role, display_name)
  values
    (actor_id, org_id, actor_user_id, 'operations_controller', 'Actor'),
    (primary_id, org_id, primary_user_id, 'coordinator', 'Primary'),
    (backup_id, org_id, backup_user_id, 'coordinator', 'Backup');
  insert into public.source_documents (
    id, organization_id, source, status, scan_status, idempotency_key,
    storage_path, original_filename, mime_type, size_bytes, sha256_hex,
    scanned_at, verified_at, verified_by_membership_id
  ) values (
    document_id, org_id, 'manual', 'verified', 'clean', 'ready-' || document_id,
    org_id || '/ready.pdf', 'ready.pdf', 'application/pdf', 1, repeat('b', 64),
    now(), now(), actor_id
  );
  insert into public.escalation_policies (
    id, organization_id, name, channels, escalation_steps
  ) values (
    policy_id, org_id, 'Ready policy', array['in_app', 'email']::public.notification_channel[],
    '[{"after_minutes":15,"recipient":"backup"}]'::jsonb
  );
  insert into public.shipments (
    id, organization_id, direction, status, reference_number, verified_source_document_id,
    primary_owner_membership_id, backup_owner_membership_id, escalation_policy_id
  ) values (
    shipment_id, org_id, 'import', 'awaiting_prerequisites', 'READY-' || shipment_id, document_id,
    primary_id, backup_id, policy_id
  );
  insert into public.deadline_clocks (
    id, organization_id, shipment_id, kind, expires_at, timezone,
    source_document_id, verified_at, verified_by_membership_id
  ) values (
    deadline_id, org_id, shipment_id, 'last_free', now() + interval '2 days',
    'Africa/Johannesburg', document_id, now(), actor_id
  );

  begin
    update public.shipments set status = 'ready_for_action' where id = shipment_id;
  exception when sqlstate '55000' then direct_blocked := true;
  end;
  if not direct_blocked then
    raise exception 'Direct readiness update bypassed the guard';
  end if;

  result := public.mark_shipment_ready(shipment_id, 1, deadline_id, actor_id, request_id);

  if (select status from public.shipments where id = shipment_id) <> 'ready_for_action'
     or (select version from public.shipments where id = shipment_id) <> 2
     or (select count(*) from public.operational_tasks task_row where task_row.shipment_id = shipment_id) <> 1
     or (select count(*) from public.alerts alert_row where alert_row.shipment_id = shipment_id and alert_row.severity = 'critical') <> 1
     or (select count(*) from public.notification_outbox where idempotency_key like request_id::text || ':%') <> 4
     or not exists (
       select 1 from public.audit_events audit_row
       where audit_row.request_id = (result ->> 'request_id')::uuid
         and audit_row.event_type = 'shipment.ready_for_action'
     ) then
    raise exception 'Readiness command did not create the complete atomic result: %', result;
  end if;

  begin
    perform public.mark_shipment_ready(shipment_id, 1, deadline_id, actor_id, gen_random_uuid());
  exception when serialization_failure then stale_blocked := true;
  end;
  if not stale_blocked then
    raise exception 'Stale expected version was accepted';
  end if;
end $$;

rollback;
