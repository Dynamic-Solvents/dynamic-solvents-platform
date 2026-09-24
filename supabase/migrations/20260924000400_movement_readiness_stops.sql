-- Movement-specific cargo rules and reviewed, ordered stop progress.
alter table public.operations_movements
  add column service_type text check (service_type in ('containerised','bulk','reefer','general_road')),
  add column direction text check (direction in ('import','export','domestic','cross_border'));

update public.operations_movements m set service_type=j.service_type,direction=j.direction
from public.operations_jobs j where j.id=m.job_id;
update public.operations_movements m set handling_requirements=j.handling_requirements
from public.operations_jobs j where j.id=m.job_id and cardinality(m.handling_requirements)=0;
update public.operations_movements m set container_reference=j.container_reference
from public.operations_jobs j where j.id=m.job_id and m.container_reference is null
  and m.service_type in ('containerised','reefer');
create function private.inherit_movement_cargo() returns trigger language plpgsql set search_path='' as $$
declare j public.operations_jobs;
begin
  select * into j from public.operations_jobs where id=new.job_id and organization_id=new.organization_id;
  if not found then raise exception 'Job unavailable' using errcode='P0002'; end if;
  if new.service_type is null and new.direction is null and cardinality(new.handling_requirements)=0
    then new.handling_requirements:=j.handling_requirements; end if;
  new.service_type:=coalesce(new.service_type,j.service_type);
  new.direction:=coalesce(new.direction,j.direction);
  if new.service_type in ('containerised','reefer') then
    new.container_reference:=coalesce(new.container_reference,j.container_reference);
  end if;
  return new;
end $$;
create trigger operations_movement_cargo_before_insert before insert on public.operations_movements
for each row execute function private.inherit_movement_cargo();
alter table public.operations_movements alter column service_type set not null,alter column direction set not null;

alter table public.operations_stops
  add column progress_status text not null default 'planned'
    check (progress_status in ('planned','arrived','completed')),
  add column progress_report_id uuid,
  add column exception_reason text,
  add column progress_by uuid,
  add column progress_at timestamptz,
  add constraint operations_stops_progress_report_fk foreign key (organization_id,progress_report_id)
    references public.driver_reports(organization_id,id),
  add constraint operations_stops_progress_by_fk foreign key (organization_id,progress_by)
    references public.organization_memberships(organization_id,id),
  add constraint operations_stops_progress_source_check check
    (progress_status='planned' or (progress_report_id is not null and exception_reason is null)
      or (progress_status='completed' and progress_report_id is null and exception_reason is not null
        and length(trim(exception_reason)) between 10 and 500));

create or replace function private.phase6_requirements_met(m public.operations_movements,j public.operations_jobs) returns boolean
language plpgsql security definer set search_path='' as $$
declare required_codes text[]:=array['cargo_checked']; required_code text;
  movement_direction text:=coalesce(m.direction,j.direction);
  movement_service text:=coalesce(m.service_type,j.service_type);
begin
  if movement_direction='import' and movement_service in ('containerised','reefer') then
    required_codes:=required_codes||array['carrier_release','customs_cleared','terminal_available'];
  elsif movement_direction='export' and movement_service in ('containerised','reefer') then
    required_codes:=required_codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance'];
  end if;
  if movement_service='reefer' or 'reefer'=any(m.handling_requirements) then required_codes:=required_codes||array['reefer_setpoint']; end if;
  if 'dangerous_goods'=any(m.handling_requirements) then required_codes:=required_codes||array['dangerous_goods_docs']; end if;
  if 'bonded'=any(m.handling_requirements) then required_codes:=required_codes||array['bonded_docs']; end if;
  foreach required_code in array required_codes loop
    if not exists(select 1 from public.operations_readiness_facts f where f.organization_id=m.organization_id
      and f.movement_id=m.id and f.code=required_code and f.revoked_at is null
      and (f.source_document_id is null or exists(select 1 from public.source_documents d
        join public.operations_job_documents l on l.organization_id=d.organization_id and l.document_id=d.id
        where d.id=f.source_document_id and d.organization_id=m.organization_id and l.job_id=j.id
          and d.status='verified' and d.scan_status='clean')))
    then return false; end if;
  end loop;
  return true;
end $$;

create or replace function public.add_operations_movement(p_actor uuid,p_job uuid,p_expected_version integer,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; j public.operations_jobs; m public.operations_movements;
  stop_value jsonb; n integer:=0;
begin
  a:=private.phase6_staff(p_actor);
  select * into j from public.operations_jobs where id=p_job and organization_id=a.organization_id for update;
  if not found then raise exception 'Job unavailable' using errcode='P0002'; end if;
  if j.version<>p_expected_version then raise exception 'Job version conflict' using errcode='40001'; end if;
  if j.status not in ('draft','accepted','planned') then raise exception 'Job cannot add movements' using errcode='23514'; end if;
  if jsonb_typeof(p_input->'stops')<>'array' or jsonb_array_length(p_input->'stops') not between 2 and 12
    then raise exception 'Two to twelve stops required' using errcode='23514'; end if;
  if p_input->>'serviceType' is not null and p_input->>'serviceType' not in ('containerised','bulk','reefer','general_road') then raise exception 'Invalid movement service' using errcode='23514'; end if;
  if p_input->>'direction' is not null and p_input->>'direction' not in ('import','export','domestic','cross_border') then raise exception 'Invalid movement direction' using errcode='23514'; end if;
  insert into public.operations_movements(organization_id,job_id,sequence_number,handling_requirements,container_reference,service_type,direction)
  values(a.organization_id,j.id,(select coalesce(max(sequence_number),0)+1 from public.operations_movements where job_id=j.id),
    coalesce(array(select jsonb_array_elements_text(p_input->'handlingRequirements')),'{}'::text[]),
    nullif(trim(p_input->>'containerReference'),''),p_input->>'serviceType',p_input->>'direction') returning * into m;
  for stop_value in select value from jsonb_array_elements(p_input->'stops') loop
    n:=n+1;
    insert into public.operations_stops(organization_id,movement_id,sequence_number,stop_type,name,address_text)
    values(a.organization_id,m.id,n,stop_value->>'type',stop_value->>'name',stop_value->>'address');
  end loop;
  update public.operations_jobs set version=version+1 where id=j.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(a.organization_id,a.user_id,a.id,'operations_movement.created','operations_movement',m.id,to_jsonb(m));
  return to_jsonb(m);
end $$;

create function public.command_operations_stop(p_actor uuid,p_movement uuid,p_stop uuid,
  p_expected_movement_version integer,p_expected_job_version integer,p_command text,
  p_report uuid default null,p_exception_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs;
  s public.operations_stops; r public.driver_reports; next_status text; prior_state jsonb;
begin
  a:=private.phase6_staff(p_actor);
  select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id;
  if not found then raise exception 'Movement unavailable' using errcode='P0002'; end if;
  select * into j from public.operations_jobs where id=m.job_id for update;
  select * into m from public.operations_movements where id=m.id for update;
  select * into s from public.operations_stops where id=p_stop and movement_id=m.id and organization_id=a.organization_id for update;
  if not found then raise exception 'Stop unavailable' using errcode='P0002'; end if;
  if m.version<>p_expected_movement_version or j.version<>p_expected_job_version then raise exception 'Version conflict' using errcode='40001'; end if;
  if m.status<>'dispatched' then raise exception 'Movement must be dispatched' using errcode='23514'; end if;
  next_status:=case when p_command='arrive' and s.progress_status='planned' then 'arrived'
    when p_command='complete' and s.progress_status in ('planned','arrived') then 'completed' else null end;
  if next_status is null then raise exception 'Stop command not allowed' using errcode='23514'; end if;
  if exists(select 1 from public.operations_stops earlier where earlier.movement_id=m.id
    and earlier.sequence_number<s.sequence_number and earlier.progress_status<>'completed')
    then raise exception 'Earlier stop incomplete' using errcode='23514'; end if;
  if p_exception_reason is not null then
    if p_command<>'complete' or p_report is not null or a.role::text not in ('administrator','director_manager')
      or length(trim(p_exception_reason)) not between 10 and 500
      then raise exception 'Manager exception requires a reason and no report' using errcode='42501'; end if;
  else
    if p_report is null then raise exception 'Verified stop report required' using errcode='23514'; end if;
    select report.* into r from public.driver_reports report
      join public.movement_access access on access.id=report.access_id and access.organization_id=report.organization_id
      where report.id=p_report and report.organization_id=a.organization_id and access.movement_id=m.id
        and report.review_status='verified' and (report.proof_path is null or report.scan_status='clean');
    if not found then raise exception 'Verified movement report required' using errcode='23514'; end if;
    if p_command='arrive' and (r.kind<>'arrived' or r.payload->>'stopId' is distinct from s.id::text)
      then raise exception 'Arrival report must match stop' using errcode='23514'; end if;
    if p_command='complete' and exists(select 1 from public.operations_stops prior
      where prior.movement_id=m.id and prior.progress_report_id=p_report)
      then raise exception 'Report already used for another stop' using errcode='23514'; end if;
    if p_command='complete' and not (
      (s.stop_type='pickup' and r.kind='collected' and r.payload->>'stopId' is not distinct from s.id::text)
      or (s.stop_type='delivery' and r.kind='completion' and
        (r.payload->>'stopId' is not distinct from s.id::text or (r.payload->>'stopId' is null and
          (select count(*) from public.operations_stops d where d.movement_id=m.id and d.stop_type='delivery')=1)))
      or (s.stop_type not in ('pickup','delivery') and r.kind in ('arrived','collected') and r.payload->>'stopId' is not distinct from s.id::text))
      then raise exception 'Completion report must match stop type' using errcode='23514'; end if;
  end if;
  prior_state:=to_jsonb(s);
  update public.operations_stops set progress_status=next_status,progress_report_id=p_report,
    exception_reason=case when p_exception_reason is null then null else trim(p_exception_reason) end,
    progress_by=a.id,progress_at=now() where id=s.id returning * into s;
  update public.operations_movements set version=version+1 where id=m.id;
  update public.operations_jobs set version=version+1 where id=j.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
  values(a.organization_id,a.user_id,a.id,'operations_stop.'||p_command,'operations_stop',s.id,
    prior_state,to_jsonb(s));
  return to_jsonb(s);
end $$;

create or replace function public.command_operations_movement(p_actor uuid,p_movement uuid,p_expected_movement_version integer,p_expected_job_version integer,p_command text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs; next_status text;
begin
  a:=private.phase6_staff(p_actor);
  select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id;
  if not found then raise exception 'Movement unavailable' using errcode='P0002'; end if;
  select * into j from public.operations_jobs where id=m.job_id for update;
  select * into m from public.operations_movements where id=p_movement for update;
  if j.version<>p_expected_job_version or m.version<>p_expected_movement_version then raise exception 'Version conflict' using errcode='40001'; end if;
  if j.status in ('draft','closed','cancelled') then raise exception 'Job cannot progress' using errcode='23514'; end if;
  next_status:=case when p_command='mark_ready' and m.status='planned' then 'ready'
    when p_command='dispatch' and m.status='ready' then 'dispatched'
    when p_command='complete' and m.status='dispatched' then 'completed'
    when p_command='cancel' and m.status in ('planned','ready','dispatched') then 'cancelled' else null end;
  if next_status is null then raise exception 'Movement command not allowed' using errcode='23514'; end if;
  if next_status in ('ready','dispatched') and not private.phase6_requirements_met(m,j)
    then raise exception 'Readiness requirements missing or source changed' using errcode='23514'; end if;
  if next_status='dispatched' and not exists(select 1 from public.movement_access x where x.movement_id=m.id and x.revoked_at is null and x.expires_at>now())
    then raise exception 'Current assignment required' using errcode='23514'; end if;
  if next_status='completed' and not exists(select 1 from public.driver_reports r join public.movement_access x on x.id=r.access_id
    where x.movement_id=m.id and r.kind='completion' and r.review_status='verified' and r.scan_status='clean')
    then raise exception 'Reviewed completion proof required' using errcode='23514'; end if;
  if next_status='completed' and exists(select 1 from public.operations_stops s where s.movement_id=m.id
    and s.progress_status<>'completed')
    then raise exception 'All stops need reviewed progress' using errcode='23514'; end if;
  update public.operations_movements set status=next_status,version=version+1 where id=m.id returning * into m;
  if next_status='cancelled' then update public.movement_access set revoked_at=now(),session_hash=null where movement_id=m.id and revoked_at is null; end if;
  update public.operations_jobs set status=case
    when not exists(select 1 from public.operations_movements where job_id=j.id and status<>'cancelled') then 'cancelled'
    when not exists(select 1 from public.operations_movements where job_id=j.id and status not in ('completed','cancelled'))
      and exists(select 1 from public.operations_movements where job_id=j.id and status='completed') then 'completed'
    when exists(select 1 from public.operations_movements where job_id=j.id and status='completed') then 'partially_completed'
    when exists(select 1 from public.operations_movements where job_id=j.id and status='dispatched') then 'dispatched'
    when not exists(select 1 from public.operations_movements where job_id=j.id and status not in ('ready','cancelled')) then 'ready'
    else 'planned' end,version=version+1 where id=j.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
  values(a.organization_id,a.user_id,a.id,'operations_movement.'||p_command,'operations_movement',m.id,
    jsonb_build_object('status',case p_command when 'mark_ready' then 'planned' when 'dispatch' then 'ready' when 'complete' then 'dispatched' else null end,'version',p_expected_movement_version),to_jsonb(m));
  return to_jsonb(m);
end $$;

revoke all on function public.command_operations_stop(uuid,uuid,uuid,integer,integer,text,uuid,text) from public,anon,authenticated;
grant execute on function public.command_operations_stop(uuid,uuid,uuid,integer,integer,text,uuid,text) to service_role;
