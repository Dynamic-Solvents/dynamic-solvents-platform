-- Published snapshots are separate from raw driver/partner reporting and private operational instructions.
alter table public.client_job_updates add column progress_snapshot jsonb;
create function public.publish_client_progress(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;j public.operations_jobs;m public.operations_movements;item jsonb;items jsonb:='[]'::jsonb;fingerprint text;replay jsonb;result_id uuid;expected_count integer;
begin
 a:=private.phase6_staff(p_actor);if a.role::text not in ('administrator','coordinator') then raise exception 'Client publication access required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('client-progress:'||a.organization_id::text||':'||a.user_id::text||':'||p_submission_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);replay:=private.replay_submission(a.organization_id,a.user_id,'client.progress.publish',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 select * into j from public.operations_jobs where id=(p_input->>'id')::uuid and organization_id=a.organization_id and client_organization_id is not null and status not in ('draft','cancelled') for update;
 if not found then raise exception 'Linked published job required' using errcode='P0002';end if;
 if j.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Job changed; review the current job' using errcode='40001';end if;
 if coalesce((p_input->>'confirmed')::boolean,false) is not true or length(trim(coalesce(p_input->>'routeFrom',''))) not between 1 and 120 or length(trim(coalesce(p_input->>'routeTo',''))) not between 1 and 120 or jsonb_typeof(p_input->'movements') is distinct from 'array' or jsonb_array_length(p_input->'movements') not between 1 and 50 then raise exception 'Review route, movement details and client audience' using errcode='22023';end if;
 select count(*) into expected_count from public.operations_movements where organization_id=a.organization_id and job_id=j.id;
 if expected_count<>jsonb_array_length(p_input->'movements') or (select count(distinct v->>'id') from jsonb_array_elements(p_input->'movements') v)<>expected_count then raise exception 'Review all current movements exactly once' using errcode='40001';end if;
 for item in select value from jsonb_array_elements(p_input->'movements') loop
  select * into m from public.operations_movements where id=(item->>'id')::uuid and organization_id=a.organization_id and job_id=j.id for update;
  if not found or m.version is distinct from (item->>'expectedVersion')::integer then raise exception 'Movement changed; refresh before publishing' using errcode='40001';end if;
  if length(trim(coalesce(item->>'label',''))) not between 1 and 120 then raise exception 'Include a client-safe movement label' using errcode='22023';end if;
  if item?'plannedQuantity' then
   if jsonb_typeof(item->'plannedQuantity') is distinct from 'number' or jsonb_typeof(item->'completedQuantity') is distinct from 'number' or (item->>'plannedQuantity')::numeric<=0 or (item->>'plannedQuantity')::numeric>1000000000 or (item->>'completedQuantity')::numeric<0 or (item->>'completedQuantity')::numeric>(item->>'plannedQuantity')::numeric or coalesce(item->>'unit','') not in ('packages','pallets','containers','kg','tonnes','litres','units') or round((item->>'plannedQuantity')::numeric,3)<>(item->>'plannedQuantity')::numeric or round((item->>'completedQuantity')::numeric,3)<>(item->>'completedQuantity')::numeric then raise exception 'Include verified quantities with a valid unit' using errcode='22023';end if;
  elsif item?'completedQuantity' or item?'unit' then raise exception 'Include both quantities and a unit' using errcode='22023';end if;
  items:=items||jsonb_build_array(jsonb_build_object('id',m.id,'label',trim(item->>'label'),'status',m.status,'plannedQuantity',item->'plannedQuantity','completedQuantity',item->'completedQuantity','unit',item->>'unit'));
 end loop;
 insert into public.client_job_updates(operator_organization_id,client_organization_id,job_id,label,created_by,progress_snapshot)
 values(a.organization_id,j.client_organization_id,j.id,'Shipment progress reviewed',a.id,jsonb_build_object('routeFrom',trim(p_input->>'routeFrom'),'routeTo',trim(p_input->>'routeTo'),'movements',items,'jobVersion',j.version)) returning id into result_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata) values(a.organization_id,a.user_id,a.id,'client.progress_published','operations_job',j.id,jsonb_build_object('updateId',result_id,'jobVersion',j.version));
 return private.complete_submission(a.organization_id,a.user_id,'client.progress.publish',p_submission_id,fingerprint,jsonb_build_object('id',result_id));
end $$;
revoke all on function public.publish_client_progress(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.publish_client_progress(uuid,uuid,jsonb) to service_role;
