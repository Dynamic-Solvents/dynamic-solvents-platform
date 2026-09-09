-- Dynamic Solvents shipment-control foundation.
-- Apply through the Supabase migration workflow only after reviewing the
-- deployment checklist in docs/portal-security-and-popia.md.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.portal_role as enum (
  'administrator',
  'director_manager',
  'operations_controller',
  'coordinator',
  'driver',
  'finance_read_only'
);

create type public.shipment_direction as enum ('import', 'export');
create type public.shipment_status as enum (
  'received',
  'needs_verification',
  'planned',
  'awaiting_prerequisites',
  'ready_for_action',
  'transport_booked',
  'driver_dispatched',
  'collected_gate_confirmed',
  'delivered_returned',
  'closed',
  'cancelled'
);
create type public.document_source as enum ('microsoft_graph', 'upload', 'manual');
create type public.document_status as enum ('received', 'extracting', 'needs_review', 'verified', 'rejected');
create type public.document_scan_status as enum ('quarantined', 'clean', 'rejected');
create type public.deadline_kind as enum ('terminal_storage', 'carrier_demurrage', 'detention', 'last_free', 'customs', 'appointment', 'vgm', 'documentation');
create type public.task_status as enum ('open', 'acknowledged', 'in_progress', 'blocked', 'completed', 'cancelled');
create type public.alert_severity as enum ('info', 'warning', 'critical');
create type public.alert_status as enum ('open', 'acknowledged', 'resolved');
create type public.notification_channel as enum ('in_app', 'email', 'whatsapp');
create type public.delivery_status as enum ('pending', 'processing', 'sent', 'delivered', 'failed', 'dead_letter');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  default_timezone text not null default 'Africa/Johannesburg',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.portal_role not null,
  display_name text not null check (length(trim(display_name)) between 1 and 160),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  is_active boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id)
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  external_code text,
  name text not null,
  location_type text not null check (location_type in ('port', 'terminal', 'depot', 'customer', 'warehouse', 'border', 'other')),
  address_text text,
  country_code char(2),
  timezone text not null default 'Africa/Johannesburg',
  raw_labels jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_labels) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.escalation_policies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  acknowledgement_minutes integer not null default 15 check (acknowledgement_minutes = 15),
  channels public.notification_channel[] not null default array['in_app', 'email', 'whatsapp']::public.notification_channel[] check (cardinality(channels) > 0),
  escalation_steps jsonb not null check (jsonb_typeof(escalation_steps) = 'array' and jsonb_array_length(escalation_steps) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.source_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  source public.document_source not null,
  status public.document_status not null default 'received',
  scan_status public.document_scan_status not null default 'quarantined',
  external_message_id text,
  idempotency_key text not null,
  storage_bucket text not null default 'shipment-documents',
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
  extraction_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(extraction_payload) = 'object'),
  extraction_confidence numeric(5,4) check (extraction_confidence between 0 and 1),
  raw_labels jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_labels) = 'object'),
  verified_at timestamptz,
  verified_by_membership_id uuid,
  scanned_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, idempotency_key),
  unique (storage_bucket, storage_path),
  foreign key (organization_id, verified_by_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict,
  check ((status = 'verified') = (verified_at is not null and verified_by_membership_id is not null)),
  check (status <> 'verified' or scan_status = 'clean'),
  check ((scan_status = 'quarantined') = (scanned_at is null)),
  check (status <> 'rejected' or rejection_reason is not null)
);

create table public.inbox_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  provider text not null check (provider in ('microsoft_graph', 'manual')),
  provider_event_id text not null,
  payload_sha256_hex text not null check (payload_sha256_hex ~ '^[0-9a-f]{64}$'),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text,
  source_document_id uuid,
  unique (organization_id, provider, provider_event_id),
  foreign key (organization_id, source_document_id)
    references public.source_documents(organization_id, id) on delete restrict
);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  direction public.shipment_direction not null,
  status public.shipment_status not null default 'received',
  reference_number text not null,
  booking_reference text,
  bill_of_lading_reference text,
  vessel_name text,
  voyage_number text,
  commodity text,
  origin_location_id uuid,
  destination_location_id uuid,
  verified_source_document_id uuid,
  primary_owner_membership_id uuid,
  backup_owner_membership_id uuid,
  escalation_policy_id uuid,
  closure_evidence_document_id uuid,
  closure_override_membership_id uuid,
  closure_override_reason text,
  version integer not null default 1 check (version > 0),
  closed_at timestamptz,
  closed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, reference_number),
  foreign key (organization_id, origin_location_id) references public.locations(organization_id, id) on delete restrict,
  foreign key (organization_id, destination_location_id) references public.locations(organization_id, id) on delete restrict,
  foreign key (organization_id, verified_source_document_id) references public.source_documents(organization_id, id) on delete restrict,
  foreign key (organization_id, primary_owner_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, backup_owner_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, escalation_policy_id) references public.escalation_policies(organization_id, id) on delete restrict,
  foreign key (organization_id, closure_evidence_document_id) references public.source_documents(organization_id, id) on delete restrict,
  foreign key (organization_id, closure_override_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  check (primary_owner_membership_id is null or primary_owner_membership_id <> backup_owner_membership_id),
  check ((status = 'closed') = (closed_at is not null)),
  check (status <> 'closed' or closed_reason is not null),
  check (
    status = 'closed'
    or (
      closure_evidence_document_id is null
      and closure_override_membership_id is null
      and closure_override_reason is null
    )
  ),
  check (
    status <> 'closed'
    or closure_evidence_document_id is not null
    or (closure_override_membership_id is not null and length(trim(closure_override_reason)) >= 10)
  )
);

create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  source_document_id uuid not null,
  issuer_name text,
  external_work_order_number text,
  issued_at timestamptz,
  expected_arrival_at timestamptz,
  amount numeric(14,2) check (amount is null or amount >= 0),
  currency char(3),
  canonical_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(canonical_payload) = 'object'),
  raw_labels jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_labels) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, issuer_name, external_work_order_number),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, source_document_id) references public.source_documents(organization_id, id) on delete restrict
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  equipment_number text,
  equipment_type text not null,
  seal_number text,
  gross_weight_kg numeric(14,3) check (gross_weight_kg is null or gross_weight_kg >= 0),
  tare_weight_kg numeric(14,3) check (tare_weight_kg is null or tare_weight_kg >= 0),
  reefer_temperature_c numeric(6,2),
  ventilation_cmh numeric(8,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  code text not null,
  label text not null,
  sequence_number integer not null check (sequence_number > 0),
  expected_at timestamptz,
  occurred_at timestamptz,
  verified_at timestamptz,
  verified_by_membership_id uuid,
  source_document_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, shipment_id, code),
  unique (organization_id, shipment_id, sequence_number),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, verified_by_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, source_document_id) references public.source_documents(organization_id, id) on delete restrict,
  check ((verified_at is null) = (verified_by_membership_id is null))
);

create table public.deadline_clocks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  kind public.deadline_kind not null,
  starts_at timestamptz,
  expires_at timestamptz not null,
  timezone text not null,
  rate_amount numeric(14,2) check (rate_amount is null or rate_amount >= 0),
  rate_currency char(3),
  rate_period text check (rate_period is null or rate_period in ('hour', 'day', 'calendar_day', 'business_day')),
  source_document_id uuid,
  verified_at timestamptz,
  verified_by_membership_id uuid,
  superseded_by_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, source_document_id) references public.source_documents(organization_id, id) on delete restrict,
  foreign key (organization_id, verified_by_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, superseded_by_id) references public.deadline_clocks(organization_id, id) on delete restrict,
  check (starts_at is null or starts_at <= expires_at),
  check ((verified_at is null) = (verified_by_membership_id is null)),
  check (
    (rate_amount is null and rate_currency is null and rate_period is null)
    or (rate_amount is not null and rate_currency is not null and rate_period is not null)
  )
);

create unique index one_active_deadline_per_kind
  on public.deadline_clocks (organization_id, shipment_id, kind)
  where superseded_by_id is null;

create table public.operational_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  task_type text not null,
  title text not null,
  status public.task_status not null default 'open',
  priority smallint not null default 3 check (priority between 1 and 5),
  assigned_membership_id uuid,
  backup_membership_id uuid,
  due_at timestamptz,
  acknowledged_at timestamptz,
  completed_at timestamptz,
  completion_evidence_document_id uuid,
  override_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, assigned_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, backup_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, completion_evidence_document_id) references public.source_documents(organization_id, id) on delete restrict,
  check (assigned_membership_id is null or assigned_membership_id <> backup_membership_id),
  check ((status = 'completed') = (completed_at is not null)),
  check (status <> 'completed' or completion_evidence_document_id is not null or override_reason is not null)
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid not null,
  task_id uuid,
  severity public.alert_severity not null,
  status public.alert_status not null default 'open',
  alert_type text not null,
  title text not null,
  details text,
  acknowledgement_due_at timestamptz,
  acknowledged_at timestamptz,
  acknowledged_by_membership_id uuid,
  resolved_at timestamptz,
  resolved_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, task_id) references public.operational_tasks(organization_id, id) on delete restrict,
  foreign key (organization_id, acknowledged_by_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, resolved_by_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  check ((acknowledged_at is null) = (acknowledged_by_membership_id is null)),
  check ((resolved_at is null) = (resolved_by_membership_id is null)),
  check (severity <> 'critical' or acknowledgement_due_at is not null)
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  alert_id uuid not null,
  channel public.notification_channel not null,
  recipient_membership_id uuid not null,
  escalation_level smallint not null default 0 check (escalation_level between 0 and 20),
  idempotency_key text not null unique,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status public.delivery_status not null default 'pending',
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, alert_id) references public.alerts(organization_id, id) on delete restrict,
  foreign key (organization_id, recipient_membership_id) references public.organization_memberships(organization_id, id) on delete restrict
);

create table public.notification_attempts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  outbox_id uuid not null,
  attempt_number integer not null check (attempt_number > 0),
  provider text not null,
  provider_message_id text,
  status public.delivery_status not null,
  error_code text,
  error_detail text,
  attempted_at timestamptz not null default now(),
  unique (organization_id, outbox_id, attempt_number),
  foreign key (organization_id, outbox_id) references public.notification_outbox(organization_id, id) on delete restrict
);

create table public.driver_access_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  task_id uuid not null,
  driver_membership_id uuid not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, task_id) references public.operational_tasks(organization_id, id) on delete restrict,
  foreign key (organization_id, driver_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  check (expires_at > created_at),
  check (used_at is null or used_at >= created_at),
  check (revoked_at is null or revoked_at >= created_at)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_membership_id uuid,
  event_type text not null,
  entity_type text not null,
  entity_id uuid,
  request_id uuid,
  source_ip inet,
  user_agent text,
  before_state jsonb,
  after_state jsonb,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz not null default now(),
  foreign key (organization_id, actor_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict
);

create index memberships_user_active_idx on public.organization_memberships (user_id, organization_id) where is_active;
create index shipments_org_status_idx on public.shipments (organization_id, status, updated_at desc);
create index shipments_owner_idx on public.shipments (organization_id, primary_owner_membership_id, status);
create index documents_org_status_idx on public.source_documents (organization_id, status, created_at desc);
create index tasks_shipment_status_idx on public.operational_tasks (organization_id, shipment_id, status);
create index tasks_assignee_status_idx on public.operational_tasks (assigned_membership_id, status, due_at);
create index alerts_open_idx on public.alerts (organization_id, acknowledgement_due_at) where status = 'open';
create index outbox_ready_idx on public.notification_outbox (available_at, created_at) where status in ('pending', 'failed');
create index audit_entity_idx on public.audit_events (organization_id, entity_type, entity_id, occurred_at desc);

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'organizations', 'organization_memberships', 'locations', 'escalation_policies',
    'source_documents', 'shipments', 'work_orders', 'equipment', 'milestones',
    'deadline_clocks', 'operational_tasks', 'alerts', 'notification_outbox'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
      table_name || '_touch_updated_at', table_name
    );
  end loop;
end $$;

create or replace function private.reject_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '55000';
end;
$$;

create trigger audit_events_append_only
before update or delete on public.audit_events
for each row execute function private.reject_mutation();

create trigger inbox_events_no_delete
before delete on public.inbox_events
for each row execute function private.reject_mutation();

create trigger notification_attempts_append_only
before update or delete on public.notification_attempts
for each row execute function private.reject_mutation();

create or replace function private.has_org_role(
  requested_organization_id uuid,
  allowed_roles public.portal_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id = requested_organization_id
        and membership.user_id = (select auth.uid())
        and membership.is_active
        and membership.role = any(allowed_roles)
    );
$$;

create or replace function private.is_assigned_driver(
  requested_shipment_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.operational_tasks task
      join public.organization_memberships membership
        on membership.id = task.assigned_membership_id
       and membership.organization_id = task.organization_id
      where task.shipment_id = requested_shipment_id
        and membership.user_id = (select auth.uid())
        and membership.role = 'driver'
        and membership.is_active
        and task.status not in ('completed', 'cancelled')
    );
$$;

create or replace function private.can_read_shipment(
  requested_organization_id uuid,
  requested_shipment_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_org_role(
      requested_organization_id,
      array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'finance_read_only']::public.portal_role[]
    )
    or private.is_assigned_driver(requested_shipment_id);
$$;

revoke all on function private.touch_updated_at() from public;
revoke all on function private.reject_mutation() from public;
revoke all on function private.has_org_role(uuid, public.portal_role[]) from public;
revoke all on function private.is_assigned_driver(uuid) from public;
revoke all on function private.can_read_shipment(uuid, uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.has_org_role(uuid, public.portal_role[]) to authenticated;
grant execute on function private.is_assigned_driver(uuid) to authenticated;
grant execute on function private.can_read_shipment(uuid, uuid) to authenticated;

create or replace function private.enforce_ready_prerequisites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ready_for_action'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    raise exception 'ready_for_action is disabled until a privileged transactional command creates its task, critical alert, notification outbox rows and audit event atomically'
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

create trigger shipments_ready_prerequisites
before insert or update of status on public.shipments
for each row execute function private.enforce_ready_prerequisites();

revoke all on function private.enforce_ready_prerequisites() from public;

create or replace function private.validate_driver_token_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.operational_tasks task
    join public.organization_memberships driver
      on driver.id = new.driver_membership_id
     and driver.organization_id = new.organization_id
    where task.id = new.task_id
      and task.organization_id = new.organization_id
      and task.assigned_membership_id = new.driver_membership_id
      and task.status not in ('completed', 'cancelled')
      and driver.role = 'driver'
      and driver.is_active
  ) then
    raise exception 'Driver token must target an active driver assigned to an open task' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger driver_tokens_validate_assignment
before insert or update on public.driver_access_tokens
for each row execute function private.validate_driver_token_assignment();

revoke all on function private.validate_driver_token_assignment() from public;

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.locations enable row level security;
alter table public.escalation_policies enable row level security;
alter table public.source_documents enable row level security;
alter table public.inbox_events enable row level security;
alter table public.shipments enable row level security;
alter table public.work_orders enable row level security;
alter table public.equipment enable row level security;
alter table public.milestones enable row level security;
alter table public.deadline_clocks enable row level security;
alter table public.operational_tasks enable row level security;
alter table public.alerts enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.notification_attempts enable row level security;
alter table public.driver_access_tokens enable row level security;
alter table public.audit_events enable row level security;

revoke all on public.organizations, public.organization_memberships, public.locations,
  public.escalation_policies, public.source_documents, public.inbox_events,
  public.shipments, public.work_orders, public.equipment, public.milestones,
  public.deadline_clocks, public.operational_tasks, public.alerts,
  public.notification_outbox, public.notification_attempts,
  public.driver_access_tokens, public.audit_events from anon, authenticated;
grant select on public.organizations, public.organization_memberships, public.locations,
  public.escalation_policies, public.source_documents, public.shipments, public.work_orders,
  public.equipment, public.milestones, public.deadline_clocks, public.operational_tasks,
  public.alerts, public.audit_events to authenticated;

create policy organizations_member_read on public.organizations
for select to authenticated
using (private.has_org_role(id, enum_range(null::public.portal_role)));

create policy memberships_self_or_operations_read on public.organization_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or private.has_org_role(
    organization_id,
    array['administrator', 'director_manager', 'operations_controller', 'coordinator']::public.portal_role[]
  )
);

create policy locations_member_read on public.locations
for select to authenticated
using (private.has_org_role(organization_id, enum_range(null::public.portal_role)));

create policy escalation_policy_operations_read on public.escalation_policies
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director_manager', 'operations_controller', 'coordinator']::public.portal_role[]
));

create policy documents_shipment_access_read on public.source_documents
for select to authenticated
using (
  private.has_org_role(
    organization_id,
    array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'finance_read_only']::public.portal_role[]
  )
  or exists (
    select 1 from public.shipments shipment
    where shipment.verified_source_document_id = source_documents.id
      and private.is_assigned_driver(shipment.id)
  )
  or exists (
    select 1 from public.operational_tasks task
    where task.completion_evidence_document_id = source_documents.id
      and private.is_assigned_driver(task.shipment_id)
  )
);

create policy shipments_scoped_read on public.shipments
for select to authenticated
using (private.can_read_shipment(organization_id, id));

create policy work_orders_scoped_read on public.work_orders
for select to authenticated
using (private.can_read_shipment(organization_id, shipment_id));

create policy equipment_scoped_read on public.equipment
for select to authenticated
using (private.can_read_shipment(organization_id, shipment_id));

create policy milestones_scoped_read on public.milestones
for select to authenticated
using (private.can_read_shipment(organization_id, shipment_id));

create policy deadlines_operations_read on public.deadline_clocks
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'finance_read_only']::public.portal_role[]
));

create policy tasks_scoped_read on public.operational_tasks
for select to authenticated
using (private.can_read_shipment(organization_id, shipment_id));

create policy alerts_scoped_read on public.alerts
for select to authenticated
using (private.can_read_shipment(organization_id, shipment_id));

create policy audit_privileged_read on public.audit_events
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director_manager', 'operations_controller']::public.portal_role[]
));

-- Private bucket. Object changes must use the Storage API; never mutate the
-- storage schema directly. The first path segment is always organization_id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shipment-documents',
  'shipment-documents',
  false,
  26214400,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage objects remain invisible until they have a verified source_documents
-- record and that record is linked to a shipment. This intentionally excludes
-- quarantine/unregistered objects, even from staff with organization access.
create policy shipment_objects_staff_read on storage.objects
for select to authenticated
using (
  bucket_id = 'shipment-documents'
  and exists (
    select 1
    from public.source_documents document
    where document.storage_bucket = bucket_id
      and document.storage_path = name
      and document.status = 'verified'
      and document.scan_status = 'clean'
      and private.has_org_role(
        document.organization_id,
        array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'finance_read_only']::public.portal_role[]
      )
      and (
        exists (
          select 1 from public.shipments shipment
          where shipment.organization_id = document.organization_id
            and shipment.verified_source_document_id = document.id
        )
        or exists (
          select 1 from public.work_orders work_order
          where work_order.organization_id = document.organization_id
            and work_order.source_document_id = document.id
        )
        or exists (
          select 1 from public.milestones milestone
          where milestone.organization_id = document.organization_id
            and milestone.source_document_id = document.id
        )
        or exists (
          select 1 from public.deadline_clocks deadline
          where deadline.organization_id = document.organization_id
            and deadline.source_document_id = document.id
        )
        or exists (
          select 1 from public.operational_tasks task
          where task.organization_id = document.organization_id
            and task.completion_evidence_document_id = document.id
        )
      )
  )
);

-- There is intentionally no authenticated INSERT policy for storage.objects.
-- A task-scoped signed-upload service must validate assignment, issue an opaque
-- object key, quarantine and scan the object, then atomically record the source
-- document before any read policy can expose it.

comment on table public.escalation_policies is
  'Critical alerts have a fixed fifteen-minute acknowledgement window. A worker must durably escalate every unacknowledged alert after each window.';

comment on table public.shipments is
  'ready_for_action and closed are intentionally disabled until privileged transactional commands are deployed; direct status updates are rejected.';

comment on table public.notification_outbox is
  'Server-only transactional outbox. Claim rows with FOR UPDATE SKIP LOCKED; do not expose payloads to clients.';
comment on table public.driver_access_tokens is
  'Server-only assignment-scoped tokens. Store SHA-256 hashes only; plaintext tokens must never enter the database.';
comment on table public.audit_events is
  'Append-only security and operational audit ledger. Corrections are represented by new events.';
