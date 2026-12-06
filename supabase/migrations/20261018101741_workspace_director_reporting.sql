-- Aggregate in PostgreSQL; row caps must never silently change operational totals.
create function public.read_director_workspace(p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.organization_memberships; result jsonb;
begin
 a:=private.phase6_staff(p_actor);
 if a.role::text not in ('administrator','director') then raise exception 'Leadership access required' using errcode='42501';end if;
 with jobs as (select * from public.operations_jobs where organization_id=a.organization_id),
 movements as (select * from public.operations_movements where organization_id=a.organization_id),
 gaps as (select m.* from movements m where m.status='completed' and not exists (
  select 1 from public.movement_access g join public.driver_reports r on r.access_id=g.id and r.organization_id=g.organization_id
  where g.movement_id=m.id and g.organization_id=a.organization_id and r.kind='completion' and r.review_status='verified' and r.scan_status='clean' and r.proof_path is not null)),
 risks as (select * from jobs where status not in ('completed','closed','cancelled') and committed_delivery_at<now()),
 commitments as (select snapshot->>'currency' currency,sum((snapshot->>'amountMinor')::numeric) amount from public.operations_outsourcing_offers
  where organization_id=a.organization_id and status='accepted' and revoked_at is null group by snapshot->>'currency')
 select jsonb_build_object('asOf',now(),'openJobs',(select count(*) from jobs where status not in ('closed','cancelled')),
 'activeMovements',(select count(*) from movements where status in ('ready','dispatched')),
 'assignedVehicles',(select count(distinct fleet_vehicle_id) from movements where status in ('ready','dispatched')),
 'registeredFleet',(select count(*) from public.fleet_vehicles where organization_id=a.organization_id and active),
 'absentDrivers',(select count(distinct driver_membership_id) from public.driver_absences where organization_id=a.organization_id and revoked_at is null and starts_at<=now() and ends_at>now()),
 'completedMovements',(select count(*) from movements where status='completed'),
 'evidenceGapCount',(select count(*) from gaps),
 'evidenceGaps',coalesce((select jsonb_agg(row_to_json(r)) from (select g.id movement_id,j.id job_id,j.job_number from gaps g join jobs j on j.id=g.job_id order by j.job_number,g.id limit 25) r),'[]'::jsonb),
 'overdueCount',(select count(*) from risks),
 'overdue',coalesce((select jsonb_agg(row_to_json(r)) from (select id,job_number,committed_delivery_at from risks order by committed_delivery_at,id limit 25) r),'[]'::jsonb),
 'missingCommitments',(select count(*) from jobs where status not in ('completed','closed','cancelled') and committed_delivery_at is null),
 'pendingDirectorDecisions',(select count(*) from public.operations_outsourcing where organization_id=a.organization_id and status='awaiting_review'),
 'partnerCommitments',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'amountMinor',amount::text)) from commitments),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.read_director_workspace(uuid) from public,anon,authenticated;
grant execute on function public.read_director_workspace(uuid) to service_role;

-- Private queues are observable only through aggregate health; never expose recipients or task links.
create function public.workspace_delivery_health() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('rows',jsonb_build_array(
 jsonb_build_object('queue','workspace_update_email','stale',(select count(*) from private.workspace_email_delivery where status in ('pending','processing') and next_attempt_at<now()-interval '2 hours'),'deadLetters',(select count(*) from private.workspace_email_delivery where status='review')),
 jsonb_build_object('queue','outsourcing_email','stale',(select count(*) from private.outsourcing_delivery where status in ('pending','processing') and next_attempt_at<now()-interval '2 hours'),'deadLetters',(select count(*) from private.outsourcing_delivery where status='review'))));
$$;
revoke all on function public.workspace_delivery_health() from public,anon,authenticated;
grant execute on function public.workspace_delivery_health() to service_role;
