-- Provider-neutral external event ingestion and controlled readiness command.
-- No Transnet-specific adapter or undocumented interface is assumed here.

create type public.external_event_time_class as enum ('actual', 'estimated', 'planned');
create type public.external_event_change_kind as enum ('original', 'amendment', 'correction', 'cancellation', 'reversal');
create type public.external_event_match_method as enum ('unmatched', 'container_terminal_booking', 'container_terminal_bill_of_lading', 'container_terminal_time_window', 'manual_verified');
create type public.reconciliation_status as enum ('pending', 'applied', 'duplicate', 'conflict', 'stale', 'rejected');
create type public.adapter_health as enum ('unknown', 'healthy', 'degraded', 'stale', 'failed', 'disabled');
create type public.adapter_run_status as enum ('running', 'succeeded', 'partial', 'failed');
create type public.exception_status as enum ('open', 'acknowledged', 'resolved', 'dismissed');

create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid,
  source_system text not null check (length(trim(source_system)) between 2 and 80),
  source_channel text not null check (source_channel in ('api', 'edi', 'sftp', 'scheduled_report', 'mailbox', 'email', 'portal_export', 'portal_automation', 'manual_verification', 'ocr', 'ais_feed')),
  provider_event_id text,
  provider_message_id text,
  container_number text check (container_number is null or container_number ~ '^[A-Z]{4}[0-9]{7}$'),
  booking_reference text,
  bill_of_lading_reference text,
  terminal_code text,
  facility_code text,
  vessel_name text,
  vessel_imo text check (vessel_imo is null or vessel_imo ~ '^[0-9]{7}$'),
  voyage_number text,
  event_type text not null check (length(trim(event_type)) between 2 and 120),
  event_reason text,
  temporal_classification public.external_event_time_class not null,
  effective_at timestamptz not null,
  source_timezone text not null,
  published_at timestamptz,
  ingested_at timestamptz not null default now(),
  change_kind public.external_event_change_kind not null default 'original',
  raw_payload_sha256_hex text not null check (raw_payload_sha256_hex ~ '^[0-9a-f]{64}$'),
  evidence_document_id uuid,
  parser_version text not null check (length(trim(parser_version)) between 1 and 80),
  field_confidence jsonb not null check (jsonb_typeof(field_confidence) = 'object'),
  match_method public.external_event_match_method not null default 'unmatched',
  reconciliation_status public.reconciliation_status not null default 'pending',
  superseded_event_id uuid,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, evidence_document_id) references public.source_documents(organization_id, id) on delete restrict,
  foreign key (organization_id, superseded_event_id) references public.external_events(organization_id, id) on delete restrict,
  check (published_at is null or published_at <= ingested_at),
  check ((change_kind = 'original') = (superseded_event_id is null)),
  check (superseded_event_id is null or superseded_event_id <> id),
  check (match_method = 'unmatched' or shipment_id is not null)
);

create unique index external_events_provider_dedupe_idx
  on public.external_events (organization_id, source_system, source_channel, provider_event_id)
  where provider_event_id is not null;
create unique index external_events_payload_dedupe_idx
  on public.external_events (organization_id, source_system, raw_payload_sha256_hex);
create index external_events_shipment_timeline_idx
  on public.external_events (organization_id, shipment_id, effective_at desc) where shipment_id is not null;
create index external_events_unreconciled_idx
  on public.external_events (organization_id, ingested_at) where reconciliation_status in ('pending', 'conflict');
create index external_events_container_match_idx
  on public.external_events (organization_id, container_number, terminal_code, effective_at desc) where shipment_id is null;

create table public.adapter_sync_states (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  source_identifier text not null,
  cursor_value text,
  watermark_at timestamptz,
  last_connection_at timestamptz,
  last_success_at timestamptz,
  expected_interval interval check (expected_interval is null or expected_interval > interval '0'),
  feed_lag interval check (feed_lag is null or feed_lag >= interval '0'),
  authentication_expires_at timestamptz,
  health public.adapter_health not null default 'unknown',
  failure_reason text,
  updated_at timestamptz not null default now(),
  unique (organization_id, source_identifier),
  unique (organization_id, id),
  check ((health in ('failed', 'degraded', 'stale')) or failure_reason is null)
);

create table public.adapter_sync_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  adapter_sync_state_id uuid not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status public.adapter_run_status not null default 'running',
  cursor_before text,
  cursor_after text,
  records_retrieved integer not null default 0 check (records_retrieved >= 0),
  records_applied integer not null default 0 check (records_applied >= 0),
  records_conflicted integer not null default 0 check (records_conflicted >= 0),
  records_rejected integer not null default 0 check (records_rejected >= 0),
  error_summary text,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, adapter_sync_state_id) references public.adapter_sync_states(organization_id, id) on delete restrict,
  check ((status = 'running') = (completed_at is null)),
  check (records_applied + records_conflicted + records_rejected <= records_retrieved)
);

create index adapter_sync_runs_state_idx on public.adapter_sync_runs (adapter_sync_state_id, started_at desc);
create index adapter_sync_states_health_idx on public.adapter_sync_states (health, last_success_at);

create table public.reconciliation_exceptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid,
  external_event_id uuid,
  exception_type text not null check (length(trim(exception_type)) between 2 and 100),
  severity public.alert_severity not null,
  status public.exception_status not null default 'open',
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  assigned_membership_id uuid,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, external_event_id) references public.external_events(organization_id, id) on delete restrict,
  foreign key (organization_id, assigned_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  check (shipment_id is not null or external_event_id is not null),
  check ((status = 'resolved') = (resolved_at is not null)),
  check (status <> 'resolved' or length(trim(resolution_note)) >= 3)
);

create index reconciliation_exceptions_open_idx
  on public.reconciliation_exceptions (organization_id, severity, created_at) where status in ('open', 'acknowledged');

create trigger external_events_append_only before update or delete on public.external_events
for each row execute function private.reject_mutation();
create trigger adapter_sync_states_touch_updated_at before update on public.adapter_sync_states
for each row execute function private.touch_updated_at();
create trigger reconciliation_exceptions_touch_updated_at before update on public.reconciliation_exceptions
for each row execute function private.touch_updated_at();

create or replace function private.enforce_adapter_run_lifecycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'adapter_sync_runs is append-preserving' using errcode = '55000';
  end if;
  if old.status <> 'running'
     or new.status = 'running'
     or new.completed_at is null
     or new.id <> old.id
     or new.organization_id <> old.organization_id
     or new.adapter_sync_state_id <> old.adapter_sync_state_id
     or new.started_at <> old.started_at
     or new.cursor_before is distinct from old.cursor_before
     or new.created_at <> old.created_at then
    raise exception 'Adapter runs may only transition once from running to a completed result'
      using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger adapter_sync_runs_lifecycle before update or delete on public.adapter_sync_runs
for each row execute function private.enforce_adapter_run_lifecycle();
revoke all on function private.enforce_adapter_run_lifecycle() from public;

-- A transaction-scoped capability table lets the privileged command cross the
-- existing fail-closed trigger without weakening direct-update protection.
create table private.readiness_transition_capabilities (
  backend_pid integer not null,
  transaction_id bigint not null,
  shipment_id uuid not null,
  primary key (backend_pid, transaction_id, shipment_id)
);
revoke all on private.readiness_transition_capabilities from public, anon, authenticated;

create or replace function private.enforce_ready_prerequisites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ready_for_action'
     and (tg_op = 'INSERT' or old.status is distinct from new.status)
     and not exists (
       select 1 from private.readiness_transition_capabilities capability
       where capability.backend_pid = pg_backend_pid()
         and capability.transaction_id = txid_current()
         and capability.shipment_id = new.id
     ) then
    raise exception 'ready_for_action requires the privileged transactional command'
      using errcode = '55000';
  end if;

  if new.status = 'closed'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    raise exception 'closed is disabled until a privileged transactional command verifies shipment-linked completion evidence or an authorised override and appends an audit event'
      using errcode = '55000';
  end if;
  return new;
end;
$$;

create or replace function public.mark_shipment_ready(
  requested_shipment_id uuid,
  expected_version integer,
  verified_deadline_id uuid,
  actor_membership_id uuid,
  request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  shipment_row public.shipments%rowtype;
  deadline_row public.deadline_clocks%rowtype;
  task_id uuid;
  alert_id uuid;
  policy_channels public.notification_channel[];
  channel public.notification_channel;
  recipient uuid;
begin
  if request_id is null then
    raise exception 'request_id is required' using errcode = '22004';
  end if;

  select * into shipment_row from public.shipments
  where id = requested_shipment_id for update;
  if not found then raise exception 'Shipment not found' using errcode = 'P0002'; end if;
  if shipment_row.version <> expected_version then
    raise exception 'Shipment version conflict' using errcode = '40001';
  end if;
  if shipment_row.status <> 'awaiting_prerequisites' then
    raise exception 'Shipment must be awaiting_prerequisites before readiness; current status is %', shipment_row.status using errcode = '23514';
  end if;
  if shipment_row.primary_owner_membership_id is null
     or shipment_row.backup_owner_membership_id is null
     or shipment_row.escalation_policy_id is null
     or shipment_row.verified_source_document_id is null then
    raise exception 'Verified evidence, primary/backup owners and escalation policy are required' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.organization_memberships m
    where m.id = actor_membership_id and m.organization_id = shipment_row.organization_id
      and m.is_active and m.role in ('administrator', 'director_manager', 'operations_controller')
  ) then raise exception 'Actor is not permitted to mark readiness' using errcode = '42501'; end if;
  if (select count(*) from public.organization_memberships m
      where m.organization_id = shipment_row.organization_id and m.is_active
        and m.id in (shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id)) <> 2 then
    raise exception 'Both shipment owners must be active' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.source_documents d
    where d.id = shipment_row.verified_source_document_id
      and d.organization_id = shipment_row.organization_id
      and d.status = 'verified' and d.scan_status = 'clean'
  ) then raise exception 'Shipment evidence must be clean and verified' using errcode = '23514'; end if;

  select * into deadline_row from public.deadline_clocks d
  where d.id = verified_deadline_id and d.organization_id = shipment_row.organization_id
    and d.shipment_id = shipment_row.id and d.superseded_by_id is null
    and d.verified_at is not null and d.verified_by_membership_id is not null
    and d.source_document_id is not null and d.expires_at > now();
  if not found then raise exception 'A current verified future deadline is required' using errcode = '23514'; end if;
  if not exists (
    select 1 from public.source_documents d where d.id = deadline_row.source_document_id
      and d.organization_id = shipment_row.organization_id and d.status = 'verified' and d.scan_status = 'clean'
  ) then raise exception 'Deadline evidence must be clean and verified' using errcode = '23514'; end if;

  select p.channels into policy_channels from public.escalation_policies p
  where p.id = shipment_row.escalation_policy_id and p.organization_id = shipment_row.organization_id
    and p.is_active and p.acknowledgement_minutes = 15;
  if policy_channels is null then raise exception 'An active fifteen-minute escalation policy is required' using errcode = '23514'; end if;

  insert into public.operational_tasks (
    organization_id, shipment_id, task_type, title, priority,
    assigned_membership_id, backup_membership_id, due_at
  ) values (
    shipment_row.organization_id, shipment_row.id, 'pickup', 'Arrange and confirm shipment pickup', 1,
    shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id, deadline_row.expires_at
  ) returning id into task_id;

  insert into public.alerts (
    organization_id, shipment_id, task_id, severity, alert_type, title, details, acknowledgement_due_at
  ) values (
    shipment_row.organization_id, shipment_row.id, task_id, 'critical', 'shipment_ready',
    'Shipment ready for action', 'Pickup action requires acknowledgement within fifteen minutes', now() + interval '15 minutes'
  ) returning id into alert_id;

  foreach recipient in array array[shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id] loop
    foreach channel in array policy_channels loop
      insert into public.notification_outbox (
        organization_id, alert_id, channel, recipient_membership_id, idempotency_key, payload
      ) values (
        shipment_row.organization_id, alert_id, channel, recipient,
        request_id::text || ':' || recipient::text || ':' || channel::text,
        jsonb_build_object('shipment_id', shipment_row.id, 'task_id', task_id, 'alert_id', alert_id, 'deadline_at', deadline_row.expires_at)
      );
    end loop;
  end loop;

  insert into private.readiness_transition_capabilities (backend_pid, transaction_id, shipment_id)
  values (pg_backend_pid(), txid_current(), shipment_row.id);
  update public.shipments set status = 'ready_for_action', version = version + 1
  where id = shipment_row.id and version = expected_version;
  delete from private.readiness_transition_capabilities
  where backend_pid = pg_backend_pid() and transaction_id = txid_current() and shipment_id = shipment_row.id;

  insert into public.audit_events (
    organization_id, actor_user_id, actor_membership_id, event_type, entity_type,
    entity_id, request_id, before_state, after_state, metadata
  ) select
    shipment_row.organization_id, m.user_id, actor_membership_id, 'shipment.ready_for_action',
    'shipment', shipment_row.id, request_id,
    jsonb_build_object('status', shipment_row.status, 'version', shipment_row.version),
    jsonb_build_object('status', 'ready_for_action', 'version', shipment_row.version + 1),
    jsonb_build_object('deadline_id', deadline_row.id, 'task_id', task_id, 'alert_id', alert_id)
  from public.organization_memberships m where m.id = actor_membership_id;

  return jsonb_build_object('shipment_id', shipment_row.id, 'version', shipment_row.version + 1,
    'task_id', task_id, 'alert_id', alert_id, 'request_id', request_id);
end;
$$;

revoke all on function public.mark_shipment_ready(uuid, integer, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_shipment_ready(uuid, integer, uuid, uuid, uuid) to service_role;

alter table public.external_events enable row level security;
alter table public.adapter_sync_states enable row level security;
alter table public.adapter_sync_runs enable row level security;
alter table public.reconciliation_exceptions enable row level security;

revoke all on public.external_events, public.adapter_sync_states, public.adapter_sync_runs,
  public.reconciliation_exceptions from anon, authenticated;
grant select on public.external_events, public.reconciliation_exceptions to authenticated;

create policy external_events_operations_read on public.external_events for select to authenticated
using (private.has_org_role(organization_id, array['administrator', 'director_manager', 'operations_controller', 'coordinator']::public.portal_role[]));
create policy reconciliation_exceptions_operations_read on public.reconciliation_exceptions for select to authenticated
using (private.has_org_role(organization_id, array['administrator', 'director_manager', 'operations_controller', 'coordinator']::public.portal_role[]));

comment on table public.external_events is 'Append-only provider-neutral event ledger. Corrections and reversals are new events; raw evidence is referenced by digest and document.';
comment on table public.adapter_sync_states is 'Server-only current adapter health and feed freshness state.';
comment on table public.adapter_sync_runs is 'Append-only adapter execution ledger used to detect stale, zero-volume and failed feeds.';
comment on function public.mark_shipment_ready(uuid, integer, uuid, uuid, uuid) is 'Service-role-only atomic readiness transition with optimistic concurrency, verified prerequisites, task, alert, notifications and audit.';
