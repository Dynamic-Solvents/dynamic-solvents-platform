-- Separate route geography, customs/trade process and quantified cargo. Legacy unknowns stay unknown.
create function private.valid_cargo_items(items jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare item jsonb;
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>50 then return false; end if;
 for item in select value from jsonb_array_elements(items) loop
  if jsonb_typeof(item) is distinct from 'object' or (item-array['name','quantity','unit','unNumber'])<>'{}'::jsonb
   or length(trim(coalesce(item->>'name',''))) not between 1 and 160 or jsonb_typeof(item->'quantity') is distinct from 'number'
   or (item->>'quantity')::numeric<=0 or (item->>'quantity')::numeric>1000000000 or round((item->>'quantity')::numeric,3)<>(item->>'quantity')::numeric
   or coalesce(item->>'unit','') not in ('packages','pallets','containers','kg','tonnes','litres','units')
   or (item?'unNumber' and coalesce(item->>'unNumber','') !~ '^UN[0-9]{4}$') then return false; end if;
 end loop;
 return true;
exception when others then return false;
end $$;
revoke all on function private.valid_cargo_items(jsonb) from public,anon,authenticated;
alter table public.operations_jobs add column geography text check(geography in ('domestic','cross_border')),
 add column trade_process text check(trade_process in ('import','export','none')), add column cargo_items jsonb not null default '[]'::jsonb check(private.valid_cargo_items(cargo_items));
alter table public.operations_movements add column geography text check(geography in ('domestic','cross_border')),
 add column trade_process text check(trade_process in ('import','export','none'));
update public.operations_jobs set geography=case when direction in ('domestic','cross_border') then direction end,
 trade_process=case when direction in ('import','export') then direction when direction='domestic' then 'none' end;
update public.operations_movements set geography=case when direction in ('domestic','cross_border') then direction end,
 trade_process=case when direction in ('import','export') then direction when direction='domestic' then 'none' end;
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
    and m.role::text in ('administrator','director','coordinator');
  if not found then raise exception 'Staff capability required' using errcode = '42501'; end if;
  if not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'primaryOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
    or not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'backupOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
  then raise exception 'Owners must be active organization members' using errcode = '23514'; end if;

  insert into public.operations_jobs (organization_id, job_number, client_name, customer_reference, service_type, direction, cargo_summary, container_reference, handling_requirements, primary_owner_membership_id, backup_owner_membership_id,geography,trade_process,cargo_items)
  values (actor_row.organization_id, 'DS-' || upper(substr(gen_random_uuid()::text, 1, 8)), job_input->>'clientName', nullif(job_input->>'customerReference',''), job_input->>'serviceType', job_input->>'direction', job_input->>'cargoSummary', nullif(job_input->>'containerReference',''), array(select jsonb_array_elements_text(coalesce(job_input->'handlingRequirements','[]'::jsonb))), (job_input->>'primaryOwnerId')::uuid, (job_input->>'backupOwnerId')::uuid,job_input->>'geography',job_input->>'tradeProcess',coalesce(job_input->'cargoItems','[]'::jsonb))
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

create or replace function private.inherit_movement_cargo() returns trigger language plpgsql set search_path='' as $$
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
  new.geography:=coalesce(new.geography,j.geography,case when new.direction in ('domestic','cross_border') then new.direction end);
  new.trade_process:=coalesce(new.trade_process,case when new.direction in ('import','export') then new.direction when new.direction='domestic' then 'none' else j.trade_process end);
  return new;
end $$;
create or replace function private.phase6_requirements_met(m public.operations_movements,j public.operations_jobs) returns boolean
language plpgsql security definer set search_path='' as $$
declare required_codes text[]:=array['cargo_checked']; required_code text;
  movement_direction text:=coalesce(m.trade_process,j.trade_process,m.direction,j.direction); movement_service text:=coalesce(m.service_type,j.service_type);
begin
 if movement_direction='import' and movement_service in ('containerised','reefer') then required_codes:=required_codes||array['carrier_release','customs_cleared','terminal_available'];
 elsif movement_direction='export' and movement_service in ('containerised','reefer') then required_codes:=required_codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance']; end if;
 if movement_service='reefer' or 'reefer'=any(m.handling_requirements) then required_codes:=required_codes||array['reefer_setpoint']; end if;
 if 'dangerous_goods'=any(m.handling_requirements) or exists(select 1 from jsonb_array_elements(j.cargo_items) item where item?'unNumber') then required_codes:=required_codes||array['dangerous_goods_docs']; end if;
 if 'bonded'=any(m.handling_requirements) then required_codes:=required_codes||array['bonded_docs']; end if;
 if (m.trade_process in ('import','export') or coalesce(m.geography,j.geography)='cross_border') and not 'customs_cleared'=any(required_codes) then required_codes:=required_codes||array['customs_cleared']; end if;
 foreach required_code in array required_codes loop
   if not exists(select 1 from public.operations_readiness_facts f where f.organization_id=m.organization_id and f.movement_id=m.id and f.code=required_code and f.revoked_at is null
     and (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l on l.organization_id=d.organization_id and l.document_id=d.id
       where d.id=f.source_document_id and d.organization_id=m.organization_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean'))
     and (f.source_fact_id is null or exists(select 1 from public.source_verified_facts sf join public.source_report_imports r on r.id=sf.report_id and r.organization_id=sf.organization_id
       where sf.id=f.source_fact_id and sf.organization_id=m.organization_id and sf.movement_id=m.id and sf.code=f.code and sf.revoked_at is null
       and r.scan_status='clean' and r.status in ('review','invalid') and
       (sf.row_id is null and r.status='invalid' or exists(select 1 from public.source_report_rows sr where sr.id=sf.row_id and sr.organization_id=m.organization_id
          and sr.report_id=r.id and sr.job_id=j.id and sr.review_status='matched'
          and not exists(select 1 from public.source_report_rows newer where newer.organization_id=m.organization_id and newer.supersedes_row_id=sr.id and newer.review_status='matched')))))
   ) then return false; end if;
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
  insert into public.operations_movements(organization_id,job_id,sequence_number,handling_requirements,container_reference,service_type,direction,geography,trade_process)
  values(a.organization_id,j.id,(select coalesce(max(sequence_number),0)+1 from public.operations_movements where job_id=j.id),
    coalesce(array(select jsonb_array_elements_text(p_input->'handlingRequirements')),'{}'::text[]),
    nullif(trim(p_input->>'containerReference'),''),p_input->>'serviceType',p_input->>'direction',p_input->>'geography',p_input->>'tradeProcess') returning * into m;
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

create or replace function public.read_driver_task(p_session_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 g := private.driver_authority(p_session_hash);
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id;
 -- Explicit projection: no customer rates, raw work orders, staff IDs or GPS.
 return jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
 'geography',coalesce(m.geography,j.geography),'tradeProcess',coalesce(m.trade_process,j.trade_process),'cargoSummary',j.cargo_summary,'cargoItems',j.cargo_items,
 'assignee',g.assignee_name,'vehicle',g.vehicle_reference,'instructions',g.instructions,'operationsContact',g.operations_contact,
 'stops',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'address',address_text,'type',stop_type,'progressStatus',progress_status) order by sequence_number) from public.operations_stops where movement_id=m.id),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'review',review_status,'scan',scan_status,'hasProof',proof_path is not null,'observedAt',observed_at) order by received_at) from public.driver_reports where access_id=g.id),'[]'::jsonb));
end; $$;
create or replace function public.read_external_task(p_user uuid,p_access uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 g:=private.external_grant(p_user,p_access);
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id;
 return jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
 'geography',coalesce(m.geography,j.geography),'tradeProcess',coalesce(m.trade_process,j.trade_process),'cargoSummary',j.cargo_summary,'cargoItems',j.cargo_items,
 'assignee',g.assignee_name,'vehicle',g.vehicle_reference,'instructions',g.instructions,'operationsContact',g.operations_contact,
 'stops',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'address',address_text,'type',stop_type,'progressStatus',progress_status) order by sequence_number)
   from public.operations_stops where movement_id=m.id),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'review',review_status,'scan',scan_status,
   'hasProof',proof_path is not null,'observedAt',observed_at) order by received_at)
   from public.driver_reports where access_id=g.id),'[]'::jsonb));
end; $$;

revoke all on function public.create_operations_job(uuid,jsonb),public.add_operations_movement(uuid,uuid,integer,jsonb),public.read_driver_task(text),public.read_external_task(uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_operations_job(uuid,jsonb),public.add_operations_movement(uuid,uuid,integer,jsonb),public.read_driver_task(text),public.read_external_task(uuid,uuid) to service_role;
alter table private.submission_receipts drop constraint submission_receipts_operation_check;
alter table private.submission_receipts add constraint submission_receipts_operation_check check(operation in
 ('operations.job.create','operations.charge.record','client.request.create','client.publication','client.invitation','outsourcing','outsourcing.offer','operations.classify'));
create function public.update_operations_classification(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;j public.operations_jobs;p public.operations_outsourcing; fingerprint text; replay jsonb;
begin
 a:=private.phase6_staff(p_actor);
 if a.role::text not in ('administrator','coordinator') then raise exception 'Operations preparation access required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('outsourcing:'||a.organization_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'operations.classify',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 select * into j from public.operations_jobs where id=(p_input->>'jobId')::uuid and organization_id=a.organization_id for update;
 if not found then raise exception 'Job unavailable' using errcode='P0002'; end if;
 if j.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Job changed' using errcode='40001'; end if;
 perform 1 from public.operations_movements where job_id=j.id order by id for update;
 if j.status not in ('draft','accepted','planned') or exists(select 1 from public.operations_movements where job_id=j.id and status<>'planned')
  or exists(select 1 from public.movement_access g join public.operations_movements m on m.id=g.movement_id where m.job_id=j.id and g.revoked_at is null and g.expires_at>now()) then
  raise exception 'Resolve current readiness and assignment work before changing cargo classification' using errcode='23514'; end if;
 if p_input->>'geography' is null or p_input->>'tradeProcess' is null or p_input->'cargoItems' is null or jsonb_array_length(p_input->'cargoItems')<1
  or length(trim(coalesce(p_input->>'reason',''))) not between 3 and 1000 then raise exception 'Complete classification, cargo items and reason required' using errcode='22023'; end if;
 update public.operations_jobs set geography=p_input->>'geography',trade_process=p_input->>'tradeProcess',cargo_items=p_input->'cargoItems',version=version+1 where id=j.id;
 update public.operations_movements set geography=p_input->>'geography',trade_process=p_input->>'tradeProcess',version=version+1 where job_id=j.id;
 update public.operations_readiness_facts set revoked_at=now() where movement_id in(select id from public.operations_movements where job_id=j.id) and revoked_at is null;
 for p in select * from public.operations_outsourcing where movement_id in(select id from public.operations_movements where job_id=j.id) order by id for update loop
  update public.operations_outsourcing set revision=revision+1,status='changes_requested',decided_by=null,decision_note='Cargo or trade classification changed; revise and obtain fresh Director approval.',updated_at=now() where id=p.id returning * into p;
  insert into public.operations_outsourcing_history(proposal_id,organization_id,revision,action,actor_membership_id,snapshot) values(p.id,a.organization_id,p.revision,'cargo_classification_changed',a.id,to_jsonb(p));
 end loop;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata) values(a.organization_id,a.user_id,a.id,'operations.classification_changed','operations_job',j.id,jsonb_build_object('reason',p_input->>'reason','previousVersion',j.version));
 return private.complete_submission(a.organization_id,a.user_id,'operations.classify',p_submission_id,fingerprint,jsonb_build_object('id',j.id));
end $$;
revoke all on function public.update_operations_classification(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.update_operations_classification(uuid,uuid,jsonb) to service_role;
