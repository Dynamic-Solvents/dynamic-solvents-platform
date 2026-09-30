-- Phase 1: additive operational job records for container and general road work.
-- Writes remain service-command-only; authenticated users receive scoped reads.

create table public.operations_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  shipment_id uuid,
  job_number text not null,
  client_name text not null check (length(trim(client_name)) between 1 and 160),
  customer_reference text,
  service_type text not null check (service_type in ('containerised', 'bulk', 'reefer', 'general_road')),
  direction text not null check (direction in ('import', 'export', 'domestic', 'cross_border')),
  status text not null default 'draft' check (status in ('draft', 'accepted', 'planned', 'ready', 'dispatched', 'completed', 'closed', 'cancelled')),
  cargo_summary text not null check (length(trim(cargo_summary)) between 1 and 500),
  container_reference text,
  handling_requirements text[] not null default '{}',
  primary_owner_membership_id uuid not null,
  backup_owner_membership_id uuid not null,
  closure_evidence_reference text,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, job_number),
  foreign key (organization_id, shipment_id) references public.shipments(organization_id, id) on delete restrict,
  foreign key (organization_id, primary_owner_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (organization_id, backup_owner_membership_id) references public.organization_memberships(organization_id, id) on delete restrict,
  check (primary_owner_membership_id <> backup_owner_membership_id),
  check (status <> 'closed' or length(trim(closure_evidence_reference)) >= 3)
);

create table public.operations_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  job_id uuid not null,
  sequence_number integer not null check (sequence_number > 0),
  status text not null default 'planned' check (status in ('planned', 'ready', 'dispatched', 'completed', 'cancelled')),
  assigned_driver_membership_id uuid,
  vehicle_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, job_id, sequence_number),
  foreign key (organization_id, job_id) references public.operations_jobs(organization_id, id) on delete restrict,
  foreign key (organization_id, assigned_driver_membership_id) references public.organization_memberships(organization_id, id) on delete restrict
);

create table public.operations_stops (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  movement_id uuid not null,
  sequence_number integer not null check (sequence_number > 0),
  stop_type text not null check (stop_type in ('pickup', 'delivery', 'terminal', 'depot', 'customer', 'border', 'other')),
  name text not null check (length(trim(name)) between 1 and 160),
  address_text text not null check (length(trim(address_text)) between 1 and 500),
  planned_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, movement_id, sequence_number),
  foreign key (organization_id, movement_id) references public.operations_movements(organization_id, id) on delete restrict
);

create index operations_jobs_board_idx on public.operations_jobs (organization_id, status, updated_at desc);
create index operations_movements_job_idx on public.operations_movements (organization_id, job_id, sequence_number);
create index operations_stops_movement_idx on public.operations_stops (organization_id, movement_id, sequence_number);

create trigger operations_jobs_touch_updated_at before update on public.operations_jobs
for each row execute function private.touch_updated_at();
create trigger operations_movements_touch_updated_at before update on public.operations_movements
for each row execute function private.touch_updated_at();

alter table public.operations_jobs enable row level security;
alter table public.operations_movements enable row level security;
alter table public.operations_stops enable row level security;
revoke all on public.operations_jobs, public.operations_movements, public.operations_stops from anon, authenticated;
grant select on public.operations_jobs, public.operations_movements, public.operations_stops to authenticated;

create policy operations_jobs_staff_read on public.operations_jobs for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'portal_admin', 'staff']::public.portal_role[])
);
create policy operations_movements_staff_read on public.operations_movements for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'portal_admin', 'staff']::public.portal_role[])
);
create policy operations_stops_staff_read on public.operations_stops for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director_manager', 'operations_controller', 'coordinator', 'portal_admin', 'staff']::public.portal_role[])
);

create or replace function public.create_operations_job(actor_membership_id uuid, job_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor_row public.organization_memberships%rowtype;
declare created_job public.operations_jobs%rowtype;
declare movement_id uuid := gen_random_uuid();
declare stop_value jsonb;
declare stop_number integer := 0;
begin
  select * into actor_row from public.organization_memberships m
  where m.id = actor_membership_id and m.is_active
    and m.role::text in ('administrator','director_manager','operations_controller','coordinator','portal_admin','staff');
  if not found then raise exception 'Staff capability required' using errcode = '42501'; end if;
  if not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'primaryOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
    or not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'backupOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
  then raise exception 'Owners must be active organization members' using errcode = '23514'; end if;

  insert into public.operations_jobs (organization_id, job_number, client_name, customer_reference, service_type, direction, cargo_summary, container_reference, handling_requirements, primary_owner_membership_id, backup_owner_membership_id)
  values (actor_row.organization_id, 'DS-' || upper(substr(gen_random_uuid()::text, 1, 8)), job_input->>'clientName', nullif(job_input->>'customerReference',''), job_input->>'serviceType', job_input->>'direction', job_input->>'cargoSummary', nullif(job_input->>'containerReference',''), array(select jsonb_array_elements_text(coalesce(job_input->'handlingRequirements','[]'::jsonb))), (job_input->>'primaryOwnerId')::uuid, (job_input->>'backupOwnerId')::uuid)
  returning * into created_job;
  insert into public.operations_movements (id, organization_id, job_id, sequence_number) values (movement_id, actor_row.organization_id, created_job.id, 1);
  for stop_value in select value from jsonb_array_elements(job_input->'stops') loop
    stop_number := stop_number + 1;
    insert into public.operations_stops (organization_id, movement_id, sequence_number, stop_type, name, address_text)
    values (actor_row.organization_id, movement_id, stop_number, stop_value->>'type', stop_value->>'name', stop_value->>'address');
  end loop;
  if stop_number < 2 then raise exception 'At least two stops are required' using errcode = '23514'; end if;
  insert into public.audit_events (organization_id, actor_user_id, actor_membership_id, event_type, entity_type, entity_id, after_state)
  values (actor_row.organization_id, actor_row.user_id, actor_row.id, 'operations_job.created', 'operations_job', created_job.id, to_jsonb(created_job));
  return to_jsonb(created_job);
end; $$;

create or replace function public.command_operations_job(actor_membership_id uuid, job_id uuid, expected_version integer, command_name text, evidence_reference text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor_row public.organization_memberships%rowtype;
declare current_job public.operations_jobs%rowtype;
declare next_status text;
begin
  select * into actor_row from public.organization_memberships m where m.id = actor_membership_id and m.is_active
    and m.role::text in ('administrator','director_manager','operations_controller','coordinator','portal_admin','staff');
  if not found then raise exception 'Staff capability required' using errcode = '42501'; end if;
  select * into current_job from public.operations_jobs j where j.id = job_id and j.organization_id = actor_row.organization_id for update;
  if not found then raise exception 'Job not found' using errcode = 'P0002'; end if;
  if current_job.version <> expected_version then raise exception 'Job version conflict' using errcode = '40001'; end if;
  next_status := case
    when command_name = 'accept' and current_job.status = 'draft' then 'accepted'
    when command_name = 'plan' and current_job.status = 'accepted' then 'planned'
    when command_name = 'mark_ready' and current_job.status = 'planned' then 'ready'
    when command_name = 'dispatch' and current_job.status = 'ready' then 'dispatched'
    when command_name = 'complete' and current_job.status = 'dispatched' then 'completed'
    when command_name = 'close' and current_job.status = 'completed' and length(trim(coalesce(evidence_reference,''))) >= 3 then 'closed'
    when command_name = 'cancel' and current_job.status not in ('closed','cancelled') then 'cancelled'
    else null end;
  if next_status is null then raise exception 'Command is not allowed for current state' using errcode = '23514'; end if;
  update public.operations_jobs set status = next_status, version = version + 1,
    closure_evidence_reference = case when next_status = 'closed' then evidence_reference else closure_evidence_reference end
  where id = current_job.id returning * into current_job;
  update public.operations_movements set status = case next_status when 'ready' then 'ready' when 'dispatched' then 'dispatched' when 'completed' then 'completed' when 'cancelled' then 'cancelled' else status end
  where organization_id = actor_row.organization_id and operations_movements.job_id = current_job.id;
  insert into public.audit_events (organization_id, actor_user_id, actor_membership_id, event_type, entity_type, entity_id, before_state, after_state)
  values (actor_row.organization_id, actor_row.user_id, actor_row.id, 'operations_job.' || command_name, 'operations_job', current_job.id, jsonb_build_object('status', case command_name when 'accept' then 'draft' when 'plan' then 'accepted' when 'mark_ready' then 'planned' when 'dispatch' then 'ready' when 'complete' then 'dispatched' when 'close' then 'completed' else null end, 'version', expected_version), to_jsonb(current_job));
  return to_jsonb(current_job);
end; $$;

revoke all on function public.create_operations_job(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.command_operations_job(uuid, uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.create_operations_job(uuid, jsonb) to service_role;
grant execute on function public.command_operations_job(uuid, uuid, integer, text, text) to service_role;
