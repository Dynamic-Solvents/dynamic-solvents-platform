-- Historical reporting uses reviewed event times and immutable audit snapshots.
-- Legacy record edit timestamps are deliberately not used as delivery evidence.
create function public.read_director_timeliness(p_actor uuid,p_from date,p_until date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.organization_memberships; result jsonb;
begin
 a:=private.phase6_staff(p_actor);
 if a.role::text not in ('administrator','director') then raise exception 'Leadership access required' using errcode='42501';end if;
 if p_from is null or p_until is null or p_until<=p_from or p_until>p_from+366 then raise exception 'Choose a date range of at most 366 days' using errcode='22023';end if;
 with jobs as(select j.*,
   (select min(e.occurred_at) from public.audit_events e join public.operations_movements m on m.id=e.entity_id and m.organization_id=e.organization_id where m.job_id=j.id and e.event_type='operations_movement.dispatch') first_dispatch
   from public.operations_jobs j where j.organization_id=a.organization_id and j.status<>'cancelled'),
 history as(select j.*,h.id commitment_event_id,(h.after_state->>'committed_delivery_at')::timestamptz historical_due,
   coalesce((h.after_state->>'committed_delivery_at')::timestamptz,j.committed_delivery_at) cohort_due
   from jobs j left join lateral(select e.id,e.after_state from public.audit_events e
    where e.organization_id=j.organization_id and e.entity_id=j.id and e.event_type='operations.planning.commitments'
     and (j.first_dispatch is null or e.occurred_at<=j.first_dispatch)
    order by e.occurred_at desc,e.id desc limit 1) h on true),
 movement_evidence as(select m.job_id,m.id,m.status,
   count(s.id) delivery_stops,count(r.id) verified_stops,max(r.observed_at) completed_at
   from public.operations_movements m left join public.operations_stops s on s.movement_id=m.id and s.organization_id=m.organization_id and s.stop_type='delivery'
   left join public.driver_reports r on r.id=s.progress_report_id and r.organization_id=s.organization_id and s.progress_status='completed' and r.kind='completion' and r.review_status='verified' and r.reviewed_at is not null and r.scan_status='clean' and r.proof_path is not null and r.observed_at<=r.received_at
    and exists(select 1 from public.movement_access g where g.id=r.access_id and g.organization_id=m.organization_id and g.movement_id=m.id)
   where m.organization_id=a.organization_id and m.status<>'cancelled' group by m.job_id,m.id,m.status),
 completed as(select job_id,bool_and(status='completed') all_completed,
   bool_and(delivery_stops>0 and verified_stops=delivery_stops) evidence_complete,max(completed_at) completed_at,count(*) movements
   from movement_evidence group by job_id),
 cohort as(select h.*,c.all_completed,c.evidence_complete,c.completed_at,
    h.commitment_event_id is not null and h.historical_due is not null and h.first_dispatch is not null known_commitment
    from history h left join completed c on c.job_id=h.id
    where h.cohort_due>=p_from::timestamp at time zone 'Africa/Johannesburg' and h.cohort_due<p_until::timestamp at time zone 'Africa/Johannesburg'),
 classified as(select *,case
    when not coalesce(all_completed,false) then 'unfinished'
    when not known_commitment then 'missing_commitment_history'
    when not coalesce(evidence_complete,false) then 'missing_completion_evidence'
    when completed_at<=historical_due then 'on_time' else 'late' end outcome from cohort)
 select jsonb_build_object('asOf',now(),'from',p_from,'until',p_until,'timeZone','Africa/Johannesburg',
  'cohortCount',(select count(*) from classified),'onTime',(select count(*) from classified where outcome='on_time'),
  'late',(select count(*) from classified where outcome='late'),'unfinished',(select count(*) from classified where outcome='unfinished'),
  'missingCommitmentHistory',(select count(*) from classified where outcome='missing_commitment_history'),
  'missingCompletionEvidence',(select count(*) from classified where outcome='missing_completion_evidence'),
  'withoutDeliveryCommitment',(select count(*) from history where cohort_due is null),
  'items',coalesce((select jsonb_agg(to_jsonb(r) order by r.due_at,r.id) from(select id,job_number,cohort_due due_at,completed_at,outcome from classified order by cohort_due,id limit 25) r),'[]'::jsonb),
  'deadlineExposure',jsonb_build_object('status','requires_verified_rate_and_time_rules','amount',null)) into result;
 return result;
end $$;
revoke all on function public.read_director_timeliness(uuid,date,date) from public,anon,authenticated;
grant execute on function public.read_director_timeliness(uuid,date,date) to service_role;
