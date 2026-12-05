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

  if to_regprocedure('public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid)') is not null
     or has_function_privilege('anon', 'public.command_operations_movement(uuid,uuid,integer,integer,text)', 'execute')
     or has_function_privilege('authenticated', 'public.command_operations_movement(uuid,uuid,integer,integer,text)', 'execute')
     or not has_function_privilege('service_role', 'public.command_operations_movement(uuid,uuid,integer,integer,text)', 'execute') then
    raise exception 'Only the service-role canonical readiness command may remain';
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

-- The readiness and audit integration moved to model-consolidation.test.ts.
rollback;
