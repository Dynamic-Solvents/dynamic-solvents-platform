-- Task authority is checked by each existing reader before this explicit safe projection.
create function private.driver_planning_projection(p_movement uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('handlingInstructions',jsonb_build_object(
  'reeferEnabled',m.handling_instructions->'reeferEnabled','setpointC',m.handling_instructions->'setpointC',
  'toleranceC',m.handling_instructions->'toleranceC','checkIntervalMinutes',m.handling_instructions->'checkIntervalMinutes',
  'instructions',m.handling_instructions->'instructions'),
 'handoverQuantities',coalesce((select jsonb_agg(jsonb_build_object('stopId',q.stop_id,'name',q.cargo_snapshot->>'name','unit',q.cargo_snapshot->>'unit','expected',q.expected) order by q.stop_id,q.cargo_index)
   from public.operations_quantity_allocations q where q.organization_id=m.organization_id and q.movement_id=m.id),'[]'::jsonb))
 from public.operations_movements m where m.id=p_movement;
$$;
revoke all on function private.driver_planning_projection(uuid) from public,anon,authenticated;
grant execute on function private.driver_planning_projection(uuid) to service_role;
create or replace function public.read_driver_task(p_session_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 g := private.driver_authority(p_session_hash);
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id;
 -- Explicit projection: no customer rates, raw work orders, staff IDs or GPS.
 return private.driver_planning_projection(m.id)||jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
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
 return private.driver_planning_projection(m.id)||jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
 'geography',coalesce(m.geography,j.geography),'tradeProcess',coalesce(m.trade_process,j.trade_process),'cargoSummary',j.cargo_summary,'cargoItems',j.cargo_items,
 'assignee',g.assignee_name,'vehicle',g.vehicle_reference,'instructions',g.instructions,'operationsContact',g.operations_contact,
 'stops',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'address',address_text,'type',stop_type,'progressStatus',progress_status) order by sequence_number)
   from public.operations_stops where movement_id=m.id),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'review',review_status,'scan',scan_status,
   'hasProof',proof_path is not null,'observedAt',observed_at) order by received_at)
   from public.driver_reports where access_id=g.id),'[]'::jsonb));
end; $$;

