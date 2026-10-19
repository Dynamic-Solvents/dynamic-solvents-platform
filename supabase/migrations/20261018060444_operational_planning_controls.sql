do $$ declare existing_check text; begin
 select pg_get_expr(conbin,conrelid) into existing_check from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation = %L)',existing_check,'operations.planning');
end $$;
-- Planning commands are service-only; the HTTP boundary checks current MFA staff membership.
-- No commercial appointment is cancelled implicitly and no reefer operating defaults are invented.
alter table public.operations_jobs add column committed_pickup_at timestamptz, add column committed_delivery_at timestamptz,
 add constraint operations_commitment_order check(committed_pickup_at is null or committed_delivery_at is null or committed_delivery_at>=committed_pickup_at);
alter table public.operations_movements add column fleet_vehicle_id uuid, add column scheduled_start_at timestamptz,
 add column scheduled_end_at timestamptz, add column planning_instructions text not null default '' check(length(planning_instructions)<=2000),
 add column handling_instructions jsonb not null default '{}'::jsonb,
 add foreign key(organization_id,fleet_vehicle_id) references public.fleet_vehicles(organization_id,id),
 add constraint movement_schedule_order check((scheduled_start_at is null and scheduled_end_at is null and fleet_vehicle_id is null) or (scheduled_start_at is not null and scheduled_end_at>scheduled_start_at));
create table public.fleet_unavailability (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),vehicle_id uuid not null,
 starts_at timestamptz not null,ends_at timestamptz not null,reason text not null check(length(trim(reason)) between 3 and 1000),
 created_by uuid not null,created_at timestamptz not null default now(),revoked_at timestamptz,revoked_by uuid,revocation_reason text,
 foreign key(organization_id,vehicle_id) references public.fleet_vehicles(organization_id,id),
 foreign key(organization_id,created_by) references public.organization_memberships(organization_id,id),check(ends_at>starts_at)
);
create index fleet_unavailability_window on public.fleet_unavailability(organization_id,vehicle_id,starts_at,ends_at) where revoked_at is null;
create table public.operations_quantity_allocations (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),movement_id uuid not null,stop_id uuid not null,
 cargo_index integer not null check(cargo_index between 0 and 49),cargo_snapshot jsonb not null,expected numeric(12,3) not null check(expected>0),
 received numeric(12,3) check(received>=0),damaged numeric(12,3) check(damaged>=0),source_document_id uuid,reviewed_by uuid,reviewed_at timestamptz,review_note text,
 foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),foreign key(organization_id,stop_id) references public.operations_stops(organization_id,id),
 foreign key(organization_id,source_document_id) references public.source_documents(organization_id,id),foreign key(organization_id,reviewed_by) references public.organization_memberships(organization_id,id),
 unique(movement_id,stop_id,cargo_index),check(received is null and damaged is null or received is not null and damaged is not null and damaged<=received)
);
alter table public.fleet_unavailability enable row level security;
alter table public.operations_quantity_allocations enable row level security;
revoke all on public.fleet_unavailability,public.operations_quantity_allocations from public,anon,authenticated;
grant all on public.fleet_unavailability,public.operations_quantity_allocations to service_role;
create index quantity_allocation_movement on public.operations_quantity_allocations(organization_id,movement_id,cargo_index);
create index movement_fleet_window on public.operations_movements(organization_id,fleet_vehicle_id,scheduled_start_at,scheduled_end_at);

create function private.planning_material_changed(p_job uuid,p_movement uuid,p_actor uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare proposal public.operations_outsourcing;
begin
 update public.operations_readiness_facts set revoked_at=now() where revoked_at is null and movement_id in(select id from public.operations_movements where job_id=p_job and (p_movement is null or id=p_movement));
 for proposal in select * from public.operations_outsourcing where movement_id in(select id from public.operations_movements where job_id=p_job and (p_movement is null or id=p_movement)) order by id for update loop
  update public.operations_outsourcing set revision=revision+1,status='changes_requested',decided_by=null,decision_note='Operational plan changed; review revised scope and obtain fresh Director approval.',updated_at=now() where id=proposal.id returning * into proposal;
  insert into public.operations_outsourcing_history(proposal_id,organization_id,revision,action,actor_membership_id,snapshot) values(proposal.id,proposal.organization_id,proposal.revision,'operational_plan_changed',p_actor,to_jsonb(proposal)||jsonb_build_object('reason',p_reason));
 end loop;
end $$;
revoke all on function private.planning_material_changed(uuid,uuid,uuid,text) from public,anon,authenticated;

create function public.submit_operations_planning(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;j public.operations_jobs;m public.operations_movements;v public.fleet_vehicles;
 fingerprint text;replay jsonb;action text:=p_input->>'action';change_reason text:=trim(coalesce(p_input->>'reason',''));result_id uuid;
 stop jsonb;position integer:=0;allocation public.operations_quantity_allocations;item jsonb;expected_qty numeric;remaining_qty numeric;
 starts_at_value timestamptz;ends_at_value timestamptz;old_state jsonb;new_state jsonb;affected uuid;
begin
 a:=private.phase6_staff(p_actor);
 if a.role::text not in ('administrator','coordinator') then raise exception 'Operations preparation access required' using errcode='42501';end if;
 if p_submission_id is null or length(change_reason) not between 3 and 1000 then raise exception 'Submission and reason required' using errcode='22023';end if;
 -- Same order as outsourcing: organization advisory -> organization row -> job -> movements.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('outsourcing:'||a.organization_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'operations.planning',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 if action in ('vehicle_register','vehicle_unavailable','vehicle_available') then
  if a.role::text<>'administrator' then raise exception 'Administrator fleet management required' using errcode='42501';end if;
  if action='vehicle_register' then
   if exists(select 1 from public.fleet_vehicles where organization_id=a.organization_id and upper(trim(reference))=upper(trim(p_input->>'reference'))) then raise exception 'Vehicle reference already registered' using errcode='23514';end if;
   if length(trim(coalesce(p_input->>'reference',''))) not between 2 and 80 or p_input->>'trackerIdentifier' is not null and length(trim(p_input->>'trackerIdentifier')) not between 2 and 120 then raise exception 'Invalid vehicle' using errcode='22023';end if;
   insert into public.fleet_vehicles(organization_id,reference,tracker_identifier) values(a.organization_id,trim(p_input->>'reference'),nullif(trim(p_input->>'trackerIdentifier'),'')) returning id into result_id;
  elsif action='vehicle_unavailable' then
   select * into v from public.fleet_vehicles where id=(p_input->>'vehicleId')::uuid and organization_id=a.organization_id and active for update;
   if not found then raise exception 'Vehicle unavailable' using errcode='P0002';end if;
   starts_at_value:=(p_input->>'startsAt')::timestamptz;ends_at_value:=(p_input->>'endsAt')::timestamptz;
   if starts_at_value is null or ends_at_value is null or ends_at_value<=starts_at_value then raise exception 'Invalid availability window' using errcode='22023';end if;
   if exists(select 1 from public.operations_movements x where x.organization_id=a.organization_id and x.fleet_vehicle_id=v.id and x.status not in ('completed','cancelled') and x.scheduled_start_at<ends_at_value and starts_at_value<x.scheduled_end_at)
    or exists(select 1 from public.movement_access g join public.operations_movements x on x.id=g.movement_id where g.organization_id=a.organization_id and upper(trim(g.vehicle_reference))=upper(trim(v.reference)) and g.revoked_at is null and g.expires_at>starts_at_value and g.created_at<ends_at_value and x.status not in ('completed','cancelled'))
    then raise exception 'Reassign or release affected movements before marking the vehicle unavailable' using errcode='23514';end if;
   insert into public.fleet_unavailability(organization_id,vehicle_id,starts_at,ends_at,reason,created_by) values(a.organization_id,v.id,starts_at_value,ends_at_value,change_reason,a.id) returning id into result_id;
  else
   update public.fleet_unavailability set revoked_at=now(),revoked_by=a.id,revocation_reason=change_reason where id=(p_input->>'windowId')::uuid and organization_id=a.organization_id and revoked_at is null returning id into result_id;
   if result_id is null then raise exception 'Availability window changed' using errcode='40001';end if;
  end if;
 else
  select * into j from public.operations_jobs where id=(p_input->>'jobId')::uuid and organization_id=a.organization_id for update;
  if not found then raise exception 'Job unavailable' using errcode='P0002';end if;
  if j.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Job changed' using errcode='40001';end if;
  if j.status in ('closed','cancelled') then raise exception 'Closed or cancelled shipment cannot be changed' using errcode='23514';end if;
  old_state:=to_jsonb(j);result_id:=j.id;
  perform 1 from public.operations_movements where job_id=j.id order by id for update;
  if action='handover' then
   if (p_input->>'primaryOwnerId')::uuid=(p_input->>'backupOwnerId')::uuid or
    (select count(*) from public.organization_memberships where organization_id=a.organization_id and is_active and role::text in ('administrator','coordinator') and id in((p_input->>'primaryOwnerId')::uuid,(p_input->>'backupOwnerId')::uuid))<>2
    then raise exception 'Distinct active operational owners required' using errcode='23514';end if;
   update public.operations_jobs set primary_owner_membership_id=(p_input->>'primaryOwnerId')::uuid,backup_owner_membership_id=(p_input->>'backupOwnerId')::uuid where id=j.id;
  elsif action='reconcile' then
   select * into allocation from public.operations_quantity_allocations where id=(p_input->>'allocationId')::uuid and organization_id=a.organization_id and movement_id=(p_input->>'movementId')::uuid for update;
   if not found or not exists(select 1 from public.operations_movements where id=allocation.movement_id and job_id=j.id and status in ('dispatched','completed')) then raise exception 'Dispatched or completed allocation required' using errcode='23514';end if;
   if (p_input->>'received')::numeric<0 or (p_input->>'damaged')::numeric<0 or (p_input->>'damaged')::numeric>(p_input->>'received')::numeric or p_input->>'received' is null or p_input->>'damaged' is null then raise exception 'Invalid received and damaged quantities' using errcode='22023';end if;
   perform 1 from public.source_documents d join public.operations_job_documents l on l.document_id=d.id and l.organization_id=d.organization_id where d.id=(p_input->>'sourceDocumentId')::uuid and d.organization_id=a.organization_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean' for share of d,l;
   if not found then raise exception 'Clean reviewed shipment evidence required' using errcode='23514';end if;
   old_state:=to_jsonb(allocation);
   update public.operations_quantity_allocations set received=(p_input->>'received')::numeric,damaged=(p_input->>'damaged')::numeric,source_document_id=(p_input->>'sourceDocumentId')::uuid,reviewed_by=a.id,reviewed_at=now(),review_note=change_reason where id=allocation.id returning to_jsonb(operations_quantity_allocations.*) into new_state;
  else
   -- Material plan changes must happen before execution, with explicit resolution of live grants/appointments.
   if j.status not in ('draft','accepted','planned','ready') or exists(select 1 from public.operations_movements where job_id=j.id and status in ('dispatched','completed')) then raise exception 'Resolve execution before changing or cancelling the plan' using errcode='23514';end if;
   if exists(select 1 from public.movement_access g join public.operations_movements x on x.id=g.movement_id where x.job_id=j.id and g.revoked_at is null and g.expires_at>now()) then raise exception 'Revoke active assignments before changing or cancelling the plan' using errcode='23514';end if;
   if exists(select 1 from public.operations_outsourcing_offers o join public.operations_movements x on x.id=o.movement_id where x.job_id=j.id and o.revoked_at is null and o.status='accepted') then raise exception 'Resolve accepted subcontractor appointments before changing or cancelling the plan' using errcode='23514';end if;
   if action='cancel' then
    if p_input->>'impactConfirmed' is distinct from 'true' then raise exception 'Confirm cancellation impacts' using errcode='22023';end if;
    perform public.command_operations_job(a.id,j.id,j.version,'cancel',null);
    update public.operations_movements set fleet_vehicle_id=null,scheduled_start_at=null,scheduled_end_at=null where job_id=j.id;
    perform private.planning_material_changed(j.id,null,a.id,change_reason);
   elsif action='commitments' then
    update public.operations_jobs set committed_pickup_at=(p_input->>'committedPickupAt')::timestamptz,committed_delivery_at=(p_input->>'committedDeliveryAt')::timestamptz where id=j.id;
    perform private.planning_material_changed(j.id,null,a.id,change_reason);
    update public.operations_movements set status='planned',version=version+1 where job_id=j.id and status='ready';
    update public.operations_jobs set status='planned' where id=j.id and status='ready';
   else
    select * into m from public.operations_movements where id=(p_input->>'movementId')::uuid and job_id=j.id and organization_id=a.organization_id and status in ('planned','ready') for update;
    if not found then raise exception 'Plannable movement required' using errcode='P0002';end if;
    old_state:=to_jsonb(m);affected:=m.id;
    if action='movement_plan' then
     starts_at_value:=(p_input->>'startsAt')::timestamptz;ends_at_value:=(p_input->>'endsAt')::timestamptz;
     if p_input->>'vehicleId' is not null then
      select * into v from public.fleet_vehicles where id=(p_input->>'vehicleId')::uuid and organization_id=a.organization_id and active for update;
      if not found or starts_at_value is null or ends_at_value is null or ends_at_value<=starts_at_value then raise exception 'Active registered vehicle and valid reservation required' using errcode='23514';end if;
      if exists(select 1 from public.fleet_unavailability u where u.vehicle_id=v.id and u.revoked_at is null and u.starts_at<ends_at_value and starts_at_value<u.ends_at)
       or exists(select 1 from public.operations_movements x where x.organization_id=a.organization_id and x.id<>m.id and x.fleet_vehicle_id=v.id and x.status not in ('completed','cancelled') and x.scheduled_start_at<ends_at_value and starts_at_value<x.scheduled_end_at)
       or exists(select 1 from public.movement_access g join public.operations_movements x on x.id=g.movement_id where g.organization_id=a.organization_id and x.id<>m.id and upper(trim(g.vehicle_reference))=upper(trim(v.reference)) and g.revoked_at is null and g.expires_at>starts_at_value and g.created_at<ends_at_value and x.status not in ('completed','cancelled'))
       then raise exception 'Vehicle is unavailable or reserved in this window' using errcode='23514';end if;
     end if;
     if jsonb_typeof(p_input->'stops') is distinct from 'array' or jsonb_array_length(p_input->'stops') not between 2 and 12 or jsonb_array_length(p_input->'stops')<>(select count(*) from public.operations_stops where movement_id=m.id)
      or (select count(distinct s->>'id') from jsonb_array_elements(p_input->'stops') s)<>jsonb_array_length(p_input->'stops') then raise exception 'All existing stops must appear exactly once' using errcode='22023';end if;
     -- Offset avoids unique sequence collisions during a permutation; stop IDs/history stay intact.
     update public.operations_stops set sequence_number=sequence_number+1000 where movement_id=m.id;
     for stop in select value from jsonb_array_elements(p_input->'stops') loop
      position:=position+1;
      if length(trim(coalesce(stop->>'name',''))) not between 1 and 160 or length(trim(coalesce(stop->>'address',''))) not between 1 and 500 then raise exception 'Complete stop details required' using errcode='22023';end if;
      update public.operations_stops set sequence_number=position,name=trim(stop->>'name'),address_text=trim(stop->>'address'),planned_at=(stop->>'plannedAt')::timestamptz where id=(stop->>'id')::uuid and movement_id=m.id and progress_status='planned';
      if not found then raise exception 'Stop unavailable or progress already recorded' using errcode='23514';end if;
     end loop;
     update public.operations_movements set fleet_vehicle_id=(p_input->>'vehicleId')::uuid,vehicle_reference=case when p_input->>'vehicleId' is null then null else v.reference end,scheduled_start_at=starts_at_value,scheduled_end_at=ends_at_value,container_reference=nullif(trim(p_input->>'containerReference'),''),planning_instructions=coalesce(p_input->>'instructions','') where id=m.id;
    elsif action='handling' then
     if p_input->>'reeferEnabled'='true' then
      if p_input->>'setpointC' is null or p_input->>'toleranceC' is null or p_input->>'checkIntervalMinutes' is null or (p_input->>'setpointC')::numeric not between -100 and 100 or (p_input->>'toleranceC')::numeric not between 0 and 100 or (p_input->>'checkIntervalMinutes')::integer not between 1 and 10080 then raise exception 'Explicit reefer instruction values required' using errcode='22023';end if;
     elsif m.service_type='reefer' or 'reefer'=any(m.handling_requirements) then raise exception 'Reefer movements require explicit temperature instructions' using errcode='23514';end if;
     update public.operations_movements set handling_instructions=jsonb_build_object('reeferEnabled',p_input->>'reeferEnabled'='true','setpointC',p_input->'setpointC','toleranceC',p_input->'toleranceC','checkIntervalMinutes',p_input->'checkIntervalMinutes','instructions',coalesce(p_input->>'instructions','')) where id=m.id;
    elsif action='allocation' then
     if not exists(select 1 from public.operations_stops where id=(p_input->>'stopId')::uuid and movement_id=m.id and stop_type<>'pickup') then raise exception 'Allocation must identify a receiving stop in this movement' using errcode='23514';end if;
     item:=j.cargo_items->(p_input->>'cargoIndex')::integer;
     if item is null then raise exception 'Cargo item unavailable' using errcode='23514';end if;
     expected_qty:=(p_input->>'expected')::numeric;
     if expected_qty is null or expected_qty<0 or scale(expected_qty)>3 then raise exception 'Invalid expected quantity' using errcode='22023';end if;
     select coalesce(sum(q.expected),0) into remaining_qty from public.operations_quantity_allocations q join public.operations_movements x on x.id=q.movement_id where x.id=m.id and x.status<>'cancelled' and q.cargo_index=(p_input->>'cargoIndex')::integer and not(q.movement_id=m.id and q.stop_id=(p_input->>'stopId')::uuid);
     if remaining_qty+expected_qty>(item->>'quantity')::numeric then raise exception 'Movement allocations exceed shipment cargo quantity' using errcode='23514';end if;
     if expected_qty=0 then delete from public.operations_quantity_allocations where movement_id=m.id and stop_id=(p_input->>'stopId')::uuid and cargo_index=(p_input->>'cargoIndex')::integer and reviewed_at is null;
     else insert into public.operations_quantity_allocations(organization_id,movement_id,stop_id,cargo_index,cargo_snapshot,expected) values(a.organization_id,m.id,(p_input->>'stopId')::uuid,(p_input->>'cargoIndex')::integer,item,expected_qty) on conflict(movement_id,stop_id,cargo_index) do update set expected=excluded.expected,cargo_snapshot=excluded.cargo_snapshot;end if;
    else raise exception 'Unsupported planning command' using errcode='22023';end if;
    perform private.planning_material_changed(j.id,m.id,a.id,change_reason);
    update public.operations_movements set status='planned',version=version+1 where id=m.id returning to_jsonb(operations_movements.*) into new_state;
    update public.operations_jobs set status=case when status='ready' then 'planned' else status end where id=j.id;
   end if;
  end if;
  if action<>'cancel' then update public.operations_jobs set version=version+1 where id=j.id;end if;
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state,metadata) values(a.organization_id,a.user_id,a.id,'operations.planning.'||action,case when action like 'vehicle_%' then 'fleet_planning' else 'operations_job' end,result_id,old_state,coalesce(new_state,(select to_jsonb(x) from public.operations_jobs x where x.id=j.id)),jsonb_build_object('reason',change_reason,'movementId',affected,'command',p_input));
 return private.complete_submission(a.organization_id,a.user_id,'operations.planning',p_submission_id,fingerprint,jsonb_build_object('id',result_id));
end $$;
revoke all on function public.submit_operations_planning(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_operations_planning(uuid,uuid,jsonb) to service_role;

-- Prevent existing assignment endpoints from bypassing availability for a registered vehicle.
create function private.planning_assignment_availability() returns trigger language plpgsql security definer set search_path='' as $$
declare vehicle public.fleet_vehicles; movement public.operations_movements; occupancy_start timestamptz;occupancy_end timestamptz;
begin
 if new.revoked_at is not null or new.expires_at<=now() then return new;end if;
 if tg_op='UPDATE' and new.vehicle_reference is not distinct from old.vehicle_reference and new.expires_at is not distinct from old.expires_at and old.revoked_at is null then return new;end if;
 perform 1 from public.organizations where id=new.organization_id for update;
 if (select count(*) from public.fleet_vehicles where organization_id=new.organization_id and upper(trim(reference))=upper(trim(new.vehicle_reference)))>1 then raise exception 'Vehicle reference is ambiguous; reconcile registry' using errcode='23514';end if;
 select * into vehicle from public.fleet_vehicles where organization_id=new.organization_id and upper(trim(reference))=upper(trim(new.vehicle_reference));
 select * into movement from public.operations_movements where id=new.movement_id and organization_id=new.organization_id;
 occupancy_start:=coalesce(movement.scheduled_start_at,now());occupancy_end:=coalesce(movement.scheduled_end_at,new.expires_at);
 if movement.scheduled_end_at is not null and new.expires_at<movement.scheduled_end_at then raise exception 'Assignment validity must cover reserved movement window' using errcode='23514';end if;
 if movement.fleet_vehicle_id is not null and (vehicle.id is null or vehicle.id<>movement.fleet_vehicle_id) then raise exception 'Assignment must use reserved registered vehicle' using errcode='23514';end if;
 if vehicle.id is not null and (not vehicle.active or exists(select 1 from public.fleet_unavailability u where u.vehicle_id=vehicle.id and u.revoked_at is null and u.starts_at<occupancy_end and occupancy_start<u.ends_at)
  or exists(select 1 from public.operations_movements x where x.organization_id=new.organization_id and x.id<>new.movement_id and x.fleet_vehicle_id=vehicle.id and x.status not in ('completed','cancelled') and x.scheduled_start_at<occupancy_end and occupancy_start<x.scheduled_end_at)) then raise exception 'Registered vehicle unavailable during assignment validity' using errcode='23514';end if;
 return new;
end $$;
revoke all on function private.planning_assignment_availability() from public,anon,authenticated;
create trigger planning_assignment_availability before insert or update on public.movement_access for each row execute function private.planning_assignment_availability();

create function private.planning_cargo_revision_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.cargo_items is distinct from old.cargo_items and exists(select 1 from public.operations_quantity_allocations q join public.operations_movements m on m.id=q.movement_id where m.job_id=new.id) then raise exception 'Remove planned allocations before revising cargo; reviewed allocations require a separate correction' using errcode='23514';end if;
 return new;
end $$;
revoke all on function private.planning_cargo_revision_guard() from public,anon,authenticated;
create trigger planning_cargo_revision_guard before update of cargo_items on public.operations_jobs for each row execute function private.planning_cargo_revision_guard();
