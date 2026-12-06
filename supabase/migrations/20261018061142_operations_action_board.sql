-- Read-only unified operational queue. Filters and keyset pagination run after
-- the full tenant-scoped union, never after a latest-N organisation-wide fetch.
create function private.action_board_missing_readiness(m public.operations_movements,j public.operations_jobs)
returns text[] language plpgsql stable security definer set search_path='' as $$
declare codes text[]:=array['cargo_checked']; missing text[]:='{}'; required_code text;
 direction_value text:=coalesce(m.trade_process,j.trade_process,m.direction,j.direction);
 service_value text:=coalesce(m.service_type,j.service_type);
begin
 if service_value in ('containerised','reefer') and direction_value='import' then codes:=codes||array['carrier_release','customs_cleared','terminal_available'];
 elsif service_value in ('containerised','reefer') and direction_value='export' then codes:=codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance'];end if;
 if service_value='reefer' or 'reefer'=any(m.handling_requirements) then codes:=codes||array['reefer_setpoint'];end if;
 if 'dangerous_goods'=any(m.handling_requirements) or exists(select 1 from jsonb_array_elements(j.cargo_items) item where item?'unNumber') then codes:=codes||array['dangerous_goods_docs'];end if;
 if 'bonded'=any(m.handling_requirements) then codes:=codes||array['bonded_docs'];end if;
 if (m.trade_process in ('import','export') or coalesce(m.geography,j.geography)='cross_border') and not 'customs_cleared'=any(codes) then codes:=codes||array['customs_cleared'];end if;
 foreach required_code in array codes loop
  if not exists(select 1 from public.operations_readiness_facts f where f.organization_id=m.organization_id and f.movement_id=m.id and f.code=required_code and f.revoked_at is null
   and (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l on l.organization_id=d.organization_id and l.document_id=d.id
    where d.id=f.source_document_id and d.organization_id=m.organization_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean'))
   and (f.source_fact_id is null or exists(select 1 from public.source_verified_facts sf join public.source_report_imports r on r.id=sf.report_id and r.organization_id=sf.organization_id
    where sf.id=f.source_fact_id and sf.organization_id=m.organization_id and sf.movement_id=m.id and sf.code=f.code and sf.revoked_at is null
     and r.scan_status='clean' and r.status in ('review','invalid') and
     (sf.row_id is null and r.status='invalid' or exists(select 1 from public.source_report_rows sr where sr.id=sf.row_id and sr.organization_id=m.organization_id and sr.report_id=r.id and sr.job_id=j.id and sr.review_status='matched'
      and not exists(select 1 from public.source_report_rows newer where newer.organization_id=m.organization_id and newer.supersedes_row_id=sr.id and newer.review_status='matched')))))
  )then missing:=array_append(missing,required_code);end if;
 end loop;return missing;
end $$;
revoke all on function private.action_board_missing_readiness(public.operations_movements,public.operations_jobs) from public,anon,authenticated;

create function public.read_operations_action_board(p_actor uuid,p_view text default 'needs_action',p_search text default '',p_owner uuid default null,p_before_priority integer default null,p_before_at timestamptz default null,p_before_key text default null)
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
revoke all on function public.read_operations_action_board(uuid,text,text,uuid,integer,timestamptz,text) from public,anon,authenticated;
grant execute on function public.read_operations_action_board(uuid,text,text,uuid,integer,timestamptz,text) to service_role;
