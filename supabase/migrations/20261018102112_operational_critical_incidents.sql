-- Explicit staff-classified critical incidents for the current job model.
do $$ declare expression text; begin
 select pg_get_expr(conbin,conrelid) into expression from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation = %L)',expression,'operations.incident');
end $$;
create table public.operations_incidents (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),job_id uuid not null,
 category text not null check(category in ('safety','security','delivery_risk','other')),title text not null check(length(trim(title)) between 3 and 160),
 detail text not null check(length(trim(detail)) between 10 and 2000),status text not null default 'open' check(status in ('open','acknowledged','resolved')),
 owner_id uuid not null,backup_id uuid not null,current_recipient uuid,escalation_level integer not null default 0 check(escalation_level between 0 and 2),
 next_escalation_at timestamptz not null default now()+interval '15 minutes',routing_issue text,
 acknowledged_by uuid,acknowledged_at timestamptz,resolution text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(organization_id,id),foreign key(organization_id,job_id) references public.operations_jobs(organization_id,id),
 foreign key(organization_id,owner_id) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,backup_id) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,current_recipient) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,acknowledged_by) references public.organization_memberships(organization_id,id)
);
create index operations_incident_due on public.operations_incidents(next_escalation_at) where status='open' and escalation_level<2;
alter table public.operations_incidents enable row level security;
revoke all on public.operations_incidents from public,anon,authenticated;
grant select on public.operations_incidents to service_role;
create function private.route_operations_incident(p_id uuid,p_level integer) returns void
language plpgsql security definer set search_path='' as $$
declare incident public.operations_incidents;recipient public.organization_memberships;
begin
 select * into incident from public.operations_incidents where id=p_id for update;
 if p_level<2 then
  select * into recipient from public.organization_memberships m where m.id=case when p_level=0 then incident.owner_id else incident.backup_id end
   and m.organization_id=incident.organization_id and m.is_active and m.role::text in ('administrator','coordinator')
   and not exists(select 1 from public.phase4_staff_absences absence where absence.membership_id=m.id and absence.organization_id=m.organization_id and absence.revoked_at is null and absence.starts_at<=now() and absence.ends_at>now());
 else
  select m.* into recipient from public.phase4_duty_roster duty join public.organization_memberships m on m.id=duty.director_membership_id and m.organization_id=duty.organization_id
   where duty.organization_id=incident.organization_id and duty.starts_at<=now() and duty.ends_at>now() and m.is_active and m.role::text='director'
   and not exists(select 1 from public.phase4_staff_absences absence where absence.membership_id=m.id and absence.organization_id=m.organization_id and absence.revoked_at is null and absence.starts_at<=now() and absence.ends_at>now())
   order by duty.starts_at desc,duty.id limit 1;
 end if;
 update public.operations_incidents set current_recipient=recipient.id,escalation_level=p_level,next_escalation_at=now()+interval '15 minutes',updated_at=now(),routing_issue=case when recipient.id is null then 'No active available recipient at level '||p_level else null end where id=p_id;
 if recipient.id is not null then
  if not exists(select 1 from auth.users where id=recipient.user_id and email_confirmed_at is not null and email is not null) then
   update public.operations_incidents set routing_issue='Recipient has no confirmed email; use the portal and phone escalation process' where id=p_id;
  end if;
  insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,member_id,recipient_role,kind,source_id,event_key)
   select incident.organization_id,recipient.user_id,lower(u.email),'staff',recipient.id,recipient.role::text,'staff_event',incident.id,'critical-incident:'||incident.id||':'||p_level
    from auth.users u where u.id=recipient.user_id and u.email_confirmed_at is not null
   on conflict(recipient_user,event_key) do nothing;
 end if;
 insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata) values(incident.organization_id,'operations.incident.routed','operations_incident',incident.id,jsonb_build_object('level',p_level,'recipientId',recipient.id));
end $$;
create function public.command_operations_incident(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;j public.operations_jobs;i public.operations_incidents;fingerprint text;replay jsonb;action text:=p_input->>'action';
begin
 a:=private.phase6_staff(p_actor);fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'operations.incident',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 if action='create' then
  if a.role::text not in ('administrator','coordinator') then raise exception 'Operational preparation access required' using errcode='42501';end if;
  select * into j from public.operations_jobs where id=(p_input->>'jobId')::uuid and organization_id=a.organization_id for share;
  if not found or j.status in ('closed','cancelled') or p_input->>'confirmedCritical' is distinct from 'true' then raise exception 'Current shipment and explicit critical classification required' using errcode='23514';end if;
  insert into public.operations_incidents(organization_id,job_id,category,title,detail,owner_id,backup_id) values(a.organization_id,j.id,p_input->>'category',trim(p_input->>'title'),trim(p_input->>'detail'),j.primary_owner_membership_id,j.backup_owner_membership_id) returning * into i;
  perform private.route_operations_incident(i.id,0);
 else
  select * into i from public.operations_incidents where id=(p_input->>'id')::uuid and organization_id=a.organization_id for update;
  if not found or i.status='resolved' then raise exception 'Incident unavailable' using errcode='P0002';end if;
  if a.id is distinct from i.current_recipient and a.id<>i.owner_id and a.id<>i.backup_id and not (a.role::text='director' and exists(select 1 from public.phase4_duty_roster d where d.organization_id=a.organization_id and d.director_membership_id=a.id and d.starts_at<=now() and d.ends_at>now())) then raise exception 'Responsible owner or on-duty Director required' using errcode='42501';end if;
  if exists(select 1 from public.phase4_staff_absences x where x.membership_id=a.id and x.organization_id=a.organization_id and x.revoked_at is null and x.starts_at<=now() and x.ends_at>now()) then raise exception 'Member is absent' using errcode='42501';end if;
  if action='reroute' and i.status='open' and i.routing_issue is not null then perform private.route_operations_incident(i.id,i.escalation_level);
  elsif action='acknowledge' and i.status='open' then update public.operations_incidents set status='acknowledged',acknowledged_by=a.id,acknowledged_at=now(),updated_at=now() where id=i.id;
  elsif action='resolve' and i.status='acknowledged' and length(trim(coalesce(p_input->>'resolution',''))) between 10 and 2000 then update public.operations_incidents set status='resolved',resolution=trim(p_input->>'resolution'),updated_at=now() where id=i.id;
  else raise exception 'Acknowledge first; record a resolution of 10–2000 characters' using errcode='23514';end if;
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id) values(a.organization_id,a.user_id,a.id,'operations.incident.'||action,'operations_incident',i.id);
 return private.complete_submission(a.organization_id,a.user_id,'operations.incident',p_submission_id,fingerprint,jsonb_build_object('id',i.id));
end $$;
create function public.escalate_operational_incidents(p_limit integer default 20) returns integer
language plpgsql security definer set search_path='' as $$
declare incident public.operations_incidents;processed integer:=0;
begin
 for incident in select * from public.operations_incidents where status='open' and escalation_level<2 and next_escalation_at<=now() order by next_escalation_at,id for update skip locked limit least(greatest(p_limit,1),20)
 loop perform private.route_operations_incident(incident.id,incident.escalation_level+1);processed:=processed+1;end loop;
 return processed;
end $$;
revoke all on function private.route_operations_incident(uuid,integer) from public,anon,authenticated,service_role;
revoke all on function public.command_operations_incident(uuid,uuid,jsonb),public.escalate_operational_incidents(integer) from public,anon,authenticated;
grant execute on function public.command_operations_incident(uuid,uuid,jsonb),public.escalate_operational_incidents(integer) to service_role;
-- Keep personal inbox read state distinct from operational acknowledgement.
alter function private.visible_workspace_notifications(uuid,text,uuid,uuid) rename to visible_workspace_notifications_before_incidents;
create function private.visible_workspace_notifications(p_user uuid,p_kind text,p_org uuid,p_client uuid default null)
returns table(event_key text,title text,occurred_at timestamptz,href text)
language plpgsql security definer set search_path='' as $$
begin
 -- Baseline validates current membership/company authority before either branch.
 return query select * from private.visible_workspace_notifications_before_incidents(p_user,p_kind,p_org,p_client);
 if p_kind='staff' then
  return query select 'critical-incident:'||i.id::text||':'||i.escalation_level::text,
   'Critical incident requires acknowledgement'::text,i.updated_at,'/operations/jobs/'||i.job_id::text
   from public.operations_incidents i join public.organization_memberships m on m.user_id=p_user and m.organization_id=i.organization_id and m.is_active
   where i.organization_id=p_org and i.status='open' and (m.id in (i.owner_id,i.backup_id,i.current_recipient) or m.role::text='director');
 end if;
end $$;
revoke all on function private.visible_workspace_notifications(uuid,text,uuid,uuid),private.visible_workspace_notifications_before_incidents(uuid,text,uuid,uuid) from public,anon,authenticated,service_role;

-- Current incidents join the full work union before search, ranking and pagination.
create or replace function public.read_operations_action_board(p_actor uuid,p_view text default 'needs_action',p_search text default '',p_owner uuid default null,p_before_priority integer default null,p_before_at timestamptz default null,p_before_key text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor public.organization_memberships;result jsonb;today date:=(now() at time zone 'Africa/Johannesburg')::date;
begin
 select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'Current staff required' using errcode='42501';end if;
 if p_view not in ('needs_action','today','all') or length(p_search)>100 or p_search~'[[:cntrl:]]' then
  raise exception 'Invalid board filters' using errcode='22023';end if;
 if (p_before_at is null)<>(p_before_key is null) or (p_before_at is null)<>(p_before_priority is null) then raise exception 'Invalid cursor' using errcode='22023';end if;
 with scoped_jobs as (
  select j.* from public.operations_jobs j where j.organization_id=actor.organization_id
 ), work as (
  select 'incident:'||i.id key,'critical_incident' kind,i.title title,j.job_number||' · '||coalesce(i.routing_issue,'Critical shipment incident') subtitle,i.status status,
   case when i.status='open' then 'Acknowledge critical incident and review duty routing' when i.status='acknowledged' then 'Resolve acknowledged incident' else 'Review incident resolution' end action,
   coalesce(i.current_recipient,i.owner_id) owner_id,i.backup_id backup_id,'/operations/jobs/'||j.id href,i.updated_at at,i.next_escalation_at due_at,
   i.status<>'resolved' needs_action,3 priority,'{}'::text[] missing
  from public.operations_incidents i join scoped_jobs j on j.id=i.job_id where i.organization_id=actor.organization_id
  union all
  select 'job:'||j.id key,'shipment' kind,j.job_number title,j.client_name subtitle,j.status::text status,
   case when j.status='draft' then 'Review and accept instruction' when j.status='accepted' then 'Confirm plan' when j.status='completed' then 'Review evidence and close' when j.committed_delivery_at<now() and j.status not in ('closed','cancelled','completed') then 'Review overdue delivery commitment' else 'Review shipment' end action,
   j.primary_owner_membership_id owner_id,j.backup_owner_membership_id backup_id,'/operations/jobs/'||j.id href,j.updated_at at,j.committed_delivery_at due_at,
   j.status in ('draft','accepted','completed') or j.committed_delivery_at<now() and j.status not in ('closed','cancelled','completed') needs_action,
   case when j.committed_delivery_at<now() and j.status not in ('closed','cancelled','completed') then 3 else 1 end priority,'{}'::text[] missing
  from scoped_jobs j
  union all
  select 'schedule:'||m.id,'schedule',j.job_number,j.client_name||' · movement '||m.sequence_number,m.status,
   case when m.status='dispatched' then 'Follow movement execution' else 'Review scheduled pickup and dispatch plan' end,
   j.primary_owner_membership_id,j.backup_owner_membership_id,'/operations/jobs/'||j.id,j.updated_at,
   coalesce(m.scheduled_start_at,j.committed_pickup_at),coalesce(m.scheduled_start_at,j.committed_pickup_at)<now() and m.status<>'dispatched',2,'{}'::text[]
  from public.operations_movements m join scoped_jobs j on j.id=m.job_id and j.organization_id=m.organization_id
  where m.status in ('planned','ready','dispatched') and j.status not in ('cancelled','closed','completed') and coalesce(m.scheduled_start_at,j.committed_pickup_at) is not null
  union all
  select 'readiness:'||m.id,'readiness',j.job_number,j.client_name||' · movement '||m.sequence_number,m.status,
   'Resolve verified readiness requirements',j.primary_owner_membership_id,j.backup_owner_membership_id,'/operations/jobs/'||j.id,
   j.updated_at,coalesce(m.scheduled_start_at,j.committed_pickup_at),true,2,private.action_board_missing_readiness(m,j)
  from public.operations_movements m join scoped_jobs j on j.id=m.job_id and j.organization_id=m.organization_id
  where m.status in ('planned','ready') and j.status not in ('cancelled','closed','completed') and cardinality(private.action_board_missing_readiness(m,j))>0
  union all
  select 'booking:'||b.id,'booking',b.reference,c.display_name,b.status,
   case when actor.role::text='director' then 'View booking context' when b.information_requested then 'Await requested client information' else 'Review booking request' end,
   null::uuid,null::uuid,'/operations/enquiries',b.updated_at,null::timestamptz,b.status in ('submitted','under_review','information_requested'),2,'{}'::text[]
  from public.client_requests b join public.client_organizations c on c.id=b.client_organization_id and c.operator_organization_id=b.operator_organization_id
  where b.operator_organization_id=actor.organization_id
  union all
  select 'enquiry:'||e.id,'enquiry',e.subject,coalesce(e.company,e.name),e.status,
   case when e.status='awaiting_customer' then 'Follow up requested customer information' when e.status='new' then 'Triage new enquiry' else 'Review assigned enquiry' end,
   e.assigned_membership_id,null::uuid,'/operations/enquiries',e.updated_at,e.followup_at,e.status<>'closed',case when e.followup_at<now() and e.status<>'closed' then 3 else 2 end,'{}'::text[]
  from public.enquiries e where e.organization_id=actor.organization_id and
   (actor.role::text in ('administrator','director') or e.assigned_membership_id=actor.id or exists(select 1 from public.enquiry_triage_config cover where cover.organization_id=actor.organization_id and cover.cover_membership_id=actor.id and cover.cover_from<=now() and cover.cover_until>now()))
  union all
  select 'proof:'||r.id,'proof',j.job_number,j.client_name||' · '||r.kind,r.review_status,
   case when r.proof_path is not null and r.scan_status<>'clean' then 'Await clean scan before evidence review' when actor.role::text='director' then 'View submitted evidence' else 'Review driver or partner report' end,
   j.primary_owner_membership_id,j.backup_owner_membership_id,'/operations/jobs/'||j.id,r.received_at,null::timestamptz,r.review_status='pending',case when r.kind='problem' then 3 else 2 end,'{}'::text[]
  from public.driver_reports r join public.movement_access g on g.id=r.access_id and g.organization_id=r.organization_id
  join public.operations_movements m on m.id=g.movement_id and m.organization_id=g.organization_id join scoped_jobs j on j.id=m.job_id and j.organization_id=m.organization_id
  where r.organization_id=actor.organization_id
  union all
  select 'source:'||s.id,'source',s.source_name,'Source report · '||s.status,s.status,'Review source report and extracted rows',
   null::uuid,null::uuid,'/operations/sources',s.updated_at,null::timestamptz,(s.status in ('invalid','quarantined','processing') or exists(select 1 from public.source_report_rows pending where pending.organization_id=s.organization_id and pending.report_id=s.id and pending.review_status in ('pending','conflict','stale'))),1,'{}'::text[]
  from public.source_report_imports s where s.organization_id=actor.organization_id
  union all
  select 'document:'||d.id,'document',d.original_filename,'Instruction or shipment evidence',d.status::text,
   case when d.scan_status::text<>'clean' then 'Await document scan or resolve rejection' else 'Review extracted instruction or evidence' end,
   null::uuid,null::uuid,'/operations/tools',d.updated_at,null::timestamptz,d.status::text not in ('verified','rejected'),1,'{}'::text[]
  from public.source_documents d where d.organization_id=actor.organization_id
  union all
  select 'proposal:'||o.id,'outsourcing',j.job_number,j.client_name||' · revision '||o.revision,o.status,
   case when o.status='awaiting_review' and actor.role::text='director' then 'Decide exact outsourcing revision' when o.status='awaiting_review' then 'Await Director decision' when o.status='changes_requested' then 'Revise proposal for Director review' else 'View outsourcing lifecycle' end,
   j.primary_owner_membership_id,j.backup_owner_membership_id,case when actor.role::text='director' then '/operations/approvals' else '/operations/outsourcing' end,o.updated_at,o.requested_pickup,o.status in ('awaiting_review','changes_requested'),2,'{}'::text[]
  from public.operations_outsourcing o join public.operations_movements m on m.id=o.movement_id and m.organization_id=o.organization_id join scoped_jobs j on j.id=m.job_id and j.organization_id=m.organization_id
  where o.organization_id=actor.organization_id
  union all
  select 'alert:'||a.id,'critical_alert',a.title,'Legacy shipment critical alert',a.status::text,'Review critical alert and acknowledgement',null::uuid,null::uuid,'/operations/notifications',a.updated_at,a.acknowledgement_due_at,a.status::text not in ('resolved','dismissed'),3,'{}'::text[]
  from public.alerts a where a.organization_id=actor.organization_id and a.severity::text='critical'
 ), filtered as (
  select * from work w where (p_view='all' or p_view='needs_action' and w.needs_action or p_view='today' and ((w.due_at at time zone 'Africa/Johannesburg')::date=today or (w.at at time zone 'Africa/Johannesburg')::date=today))
   and (p_owner is null or w.owner_id=p_owner or w.backup_id=p_owner)
   and (p_search='' or strpos(lower(w.title||' '||w.subtitle||' '||w.kind),lower(p_search))>0)
   and (p_before_at is null or (w.priority,w.at,w.key)<(p_before_priority,p_before_at,p_before_key))
  order by priority desc,at desc,key desc limit 26
 ), labelled as (
  select f.*,owner.display_name owner_name,backup.display_name backup_name from filtered f
   left join public.organization_memberships owner on owner.organization_id=actor.organization_id and owner.id=f.owner_id
   left join public.organization_memberships backup on backup.organization_id=actor.organization_id and backup.id=f.backup_id
 ) select coalesce(jsonb_agg(to_jsonb(labelled) order by priority desc,at desc,key desc),'[]'::jsonb) into result from labelled;
 return jsonb_build_object('items',coalesce((select jsonb_agg(item order by ordinal) from jsonb_array_elements(result) with ordinality rows(item,ordinal) where ordinal<=25),'[]'::jsonb),
  'next',case when jsonb_array_length(result)>25 then jsonb_build_object('priority',result->24->'priority','at',result->24->'at','key',result->24->'key') else null end,'timeZone','Africa/Johannesburg');
end $$;
