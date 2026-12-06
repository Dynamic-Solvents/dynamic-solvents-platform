create index workspace_inbox_audit_idx on public.audit_events(organization_id,occurred_at desc) where event_type like 'outsourcing.%';
-- Read state is personal; operational acknowledgement/approval remains a separate command.
create table private.workspace_notification_reads (
 user_id uuid not null references auth.users(id), event_key text not null check(length(event_key) between 1 and 200),
 read_at timestamptz not null default now(), primary key(user_id,event_key)
);
alter table private.workspace_notification_reads enable row level security;
revoke all on private.workspace_notification_reads from public,anon,authenticated,service_role;

-- Project existing authoritative records, never internal metadata or capability credentials.
-- Visibility is recalculated on every read and mark-read; revoked resources disappear.
create function private.visible_workspace_notifications(p_user uuid,p_kind text,p_org uuid,p_client uuid default null)
returns table(event_key text,title text,occurred_at timestamptz,href text)
language plpgsql security definer set search_path='' as $$
declare member public.organization_memberships;
begin
 if p_user is null or p_org is null or p_kind is null or p_kind not in ('staff','driver','client') then raise exception 'Workspace access required' using errcode='42501'; end if;
 if p_kind in ('staff','driver') then
  select * into member from public.organization_memberships where user_id=p_user and organization_id=p_org and is_active;
  if not found or (p_kind='staff' and member.role::text not in ('administrator','director','coordinator')) or (p_kind='driver' and member.role::text<>'driver') then
   raise exception 'Workspace access required' using errcode='42501'; end if;
 else
  if p_client is null or not exists(select 1 from public.client_memberships m join public.client_organizations c on c.id=m.client_organization_id and c.operator_organization_id=m.operator_organization_id
   where m.user_id=p_user and m.operator_organization_id=p_org and m.client_organization_id=p_client and m.is_active and m.revoked_at is null and c.is_active) then
   raise exception 'Client access required' using errcode='42501'; end if;
 end if;
 if p_kind='staff' then
  return query select 'staff:'||a.id::text,
   case a.event_type when 'driver.report_received' then 'Driver report needs review' when 'outsourcing.create' then 'Outsourcing proposal submitted' when 'outsourcing.revise' then 'Outsourcing proposal revised'
    when 'outsourcing.approve' then 'Director approved a proposal' when 'outsourcing.reject' then 'Director rejected a proposal'
    when 'outsourcing.request_changes' then 'Director requested proposal changes' when 'outsourcing.partner_accepted' then 'Partner accepted an appointment'
    when 'outsourcing.partner_declined' then 'Partner declined an appointment' when 'outsourcing.update_partner' then 'Partner contact changed: fresh review required'
    when 'outsourcing.deactivate_partner' then 'Partner deactivated' when 'outsourcing.reactivate_partner' then 'Partner requires fresh verification' end,
   a.occurred_at,case when a.event_type in ('outsourcing.update_partner','outsourcing.deactivate_partner','outsourcing.reactivate_partner') then '/operations/partners'
    when a.event_type='driver.report_received' then '/operations/tools' when member.role::text='director' then '/operations/approvals' else '/operations/outsourcing' end
   from public.audit_events a where a.organization_id=p_org and a.occurred_at>=now()-interval '90 days'
    and (a.event_type in ('outsourcing.partner_accepted','outsourcing.partner_declined','outsourcing.update_partner','outsourcing.deactivate_partner','outsourcing.reactivate_partner')
     or(member.role::text in ('administrator','coordinator') and a.event_type='driver.report_received' and a.metadata->>'kind' in ('problem','completion'))
     or(member.role::text='director' and a.event_type in ('outsourcing.create','outsourcing.revise'))
     or(member.role::text in ('administrator','coordinator') and a.event_type in ('outsourcing.approve','outsourcing.reject','outsourcing.request_changes')));
  if member.role::text in ('administrator','coordinator') then
   return query select 'staff-booking:'||r.id::text||':'||r.status||':'||extract(epoch from r.updated_at)::text,
    'Booking request '||r.reference||' · '||replace(r.status,'_',' '),r.updated_at,'/operations/enquiries'::text
    from public.client_requests r where r.operator_organization_id=p_org and r.updated_at>=now()-interval '90 days';
  end if;
 elsif p_kind='client' then
  return query select 'client-update:'||u.id::text,u.label,u.created_at,'/client/jobs/'||u.job_id::text
   from public.client_job_updates u join public.operations_jobs j on j.id=u.job_id and j.organization_id=u.operator_organization_id
   where u.operator_organization_id=p_org and u.client_organization_id=p_client and j.client_organization_id=p_client and j.status<>'draft' and u.created_at>=now()-interval '90 days';
  return query select 'client-document:'||s.id::text||':'||extract(epoch from s.shared_at)::text,'Document shared: '||s.display_name,s.shared_at,'/client/documents'::text
   from public.client_document_shares s join public.operations_jobs j on j.id=s.job_id and j.organization_id=s.operator_organization_id
   join public.source_documents d on d.id=s.document_id and d.organization_id=s.operator_organization_id
   where s.operator_organization_id=p_org and s.client_organization_id=p_client and s.revoked_at is null and j.client_organization_id=p_client and j.status<>'draft'
    and d.status='verified' and d.scan_status='clean' and s.shared_at>=now()-interval '90 days';
  return query select 'client-booking:'||r.id::text||':'||r.status||':'||extract(epoch from r.updated_at)::text,
   'Booking request '||r.reference||' · '||replace(r.status,'_',' '),r.updated_at,'/client/bookings'::text
   from public.client_requests r where r.operator_organization_id=p_org and r.client_organization_id=p_client and r.updated_at>=now()-interval '90 days';
 else
  return query select 'driver-assignment:'||g.id::text,'Assignment: '||j.job_number,g.created_at,'/assignments'::text
   from public.movement_access g join public.operations_movements m on m.id=g.movement_id and m.organization_id=g.organization_id
   join public.operations_jobs j on j.id=m.job_id and j.organization_id=m.organization_id
   where g.organization_id=p_org and g.assignee_type='driver' and g.assignee_membership_id=member.id and g.driver_membership_id=member.id
    and g.revoked_at is null and g.expires_at>now() and j.status not in ('draft','closed','cancelled') and m.status not in ('completed','closed','cancelled')
    and g.created_at>=now()-interval '90 days';
 end if;
end $$;
revoke all on function private.visible_workspace_notifications(uuid,text,uuid,uuid) from public,anon,authenticated,service_role;

create function public.read_workspace_notifications(p_user uuid,p_kind text,p_org uuid,p_client uuid default null,p_before timestamptz default null,p_before_key text default null,p_unread boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if (p_before is null)<>(p_before_key is null) or length(coalesce(p_before_key,''))>200 then raise exception 'Invalid cursor' using errcode='22023'; end if;
 with visible as materialized(select v.*,r.read_at from private.visible_workspace_notifications(p_user,p_kind,p_org,p_client) v
  left join private.workspace_notification_reads r on r.user_id=p_user and r.event_key=v.event_key),
 page as(select * from visible where (not coalesce(p_unread,false) or read_at is null) and(p_before is null or (occurred_at,event_key)<(p_before,p_before_key)) order by occurred_at desc,event_key desc limit 101),
 items as(select * from page order by occurred_at desc,event_key desc limit 100)
 select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('key',event_key,'title',title,'occurredAt',occurred_at,'href',href,'readAt',read_at) order by occurred_at desc,event_key desc) from items),'[]'::jsonb),
  'unreadCount',(select count(*) from visible where read_at is null),'hasMore',(select count(*)>100 from page),'windowDays',90) into result;
 return result;
end $$;
create function public.mark_workspace_notification_read(p_user uuid,p_kind text,p_org uuid,p_client uuid,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare stamp timestamptz;
begin
 if p_key is null or length(p_key) not between 1 and 200 then raise exception 'Invalid notification' using errcode='22023'; end if;
 if not exists(select 1 from private.visible_workspace_notifications(p_user,p_kind,p_org,p_client) where event_key=p_key) then
  raise exception 'Notification unavailable' using errcode='42501'; end if;
 insert into private.workspace_notification_reads(user_id,event_key) values(p_user,p_key)
  on conflict(user_id,event_key) do update set read_at=private.workspace_notification_reads.read_at returning read_at into stamp;
 return jsonb_build_object('key',p_key,'readAt',stamp);
end $$;
revoke all on function public.read_workspace_notifications(uuid,text,uuid,uuid,timestamptz,text,boolean),public.mark_workspace_notification_read(uuid,text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.read_workspace_notifications(uuid,text,uuid,uuid,timestamptz,text,boolean),public.mark_workspace_notification_read(uuid,text,uuid,uuid,text) to service_role;
