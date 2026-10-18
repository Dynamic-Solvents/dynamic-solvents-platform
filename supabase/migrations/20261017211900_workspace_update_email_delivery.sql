-- Transactional, authenticated-link email intentions. No report/PII/commercial details in email bodies.
create table private.workspace_email_delivery (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),
 recipient_user uuid not null references auth.users(id),recipient_email text not null,
 workspace text not null check(workspace in ('staff','client','driver')),client_id uuid,member_id uuid,
 recipient_role text,kind text not null check(kind in ('client_update','client_booking','client_document','driver_assignment','staff_event')),
 source_id uuid,event_key text not null,created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','processing','sent','cancelled','review')),
 attempt_count integer not null default 0,first_attempt_at timestamptz,next_attempt_at timestamptz not null default now(),
 lease_token uuid,lease_until timestamptz,body_hash text,provider_id text,
 unique(recipient_user,event_key),check(body_hash is null or body_hash ~ '^[a-f0-9]{64}$')
);
create index workspace_email_due_idx on private.workspace_email_delivery(next_attempt_at,created_at) where status in ('pending','processing');
alter table private.workspace_email_delivery enable row level security;
revoke all on private.workspace_email_delivery from public,anon,authenticated,service_role;
create function private.client_email_authorized(p_user uuid,p_org uuid,p_client uuid,p_email text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_memberships m join public.client_organizations c on c.id=m.client_organization_id and c.operator_organization_id=m.operator_organization_id
  join auth.users u on u.id=m.user_id
  left join lateral (select d.invitation_id from public.client_invitation_delivery d where d.organization_id=p_org and d.client_organization_id=p_client and d.invited_user_id=p_user order by d.created_at desc limit 1) delivery on true
  left join lateral (select i.status,i.accepted_user_id from public.client_invitations i where i.operator_organization_id=p_org and i.client_organization_id=p_client
   and ((delivery.invitation_id is not null and i.id=delivery.invitation_id) or(delivery.invitation_id is null and i.canonical_email=lower(u.email))) order by i.created_at desc limit 1) invitation on true
  where m.user_id=p_user and m.operator_organization_id=p_org and m.client_organization_id=p_client and m.is_active and m.revoked_at is null and c.is_active
   and u.email_confirmed_at is not null and lower(u.email)=p_email and (invitation.status is null or(invitation.status='accepted' and invitation.accepted_user_id=p_user)))
$$;
create function private.workspace_email_valid(d private.workspace_email_delivery) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from auth.users where id=d.recipient_user and lower(email)=d.recipient_email and email_confirmed_at is not null) then return false; end if;
 if d.workspace='client' then
  if not private.client_email_authorized(d.recipient_user,d.organization_id,d.client_id,d.recipient_email) then return false;end if;
  if d.kind='client_booking' then return exists(select 1 from public.client_requests where id=d.source_id and operator_organization_id=d.organization_id and client_organization_id=d.client_id);end if;
  if d.kind='client_update' then return exists(select 1 from public.client_job_updates u join public.operations_jobs j on j.id=u.job_id and j.organization_id=u.operator_organization_id where u.id=d.source_id and u.operator_organization_id=d.organization_id and u.client_organization_id=d.client_id and j.client_organization_id=d.client_id and j.status<>'draft');end if;
  return exists(select 1 from public.client_document_shares s join public.operations_jobs j on j.id=s.job_id and j.organization_id=s.operator_organization_id
   join public.source_documents x on x.id=s.document_id and x.organization_id=s.operator_organization_id
   join public.operations_job_documents l on l.job_id=s.job_id and l.document_id=s.document_id and l.organization_id=s.operator_organization_id
   where s.id=d.source_id and s.operator_organization_id=d.organization_id and s.client_organization_id=d.client_id and s.revoked_at is null and j.client_organization_id=d.client_id and j.status<>'draft' and x.status='verified' and x.scan_status='clean');
 end if;
 if not exists(select 1 from public.organization_memberships where id=d.member_id and user_id=d.recipient_user and organization_id=d.organization_id and is_active and role::text=d.recipient_role) then return false;end if;
 if d.workspace='staff' then return d.recipient_role in ('administrator','director','coordinator');end if;
 return exists(select 1 from public.movement_access g join public.operations_movements m on m.id=g.movement_id and m.organization_id=g.organization_id
  join public.operations_jobs j on j.id=m.job_id and j.organization_id=m.organization_id where g.id=d.source_id and g.organization_id=d.organization_id and g.assignee_type='driver'
   and g.assignee_membership_id=d.member_id and g.driver_membership_id=d.member_id and g.revoked_at is null and g.expires_at>now() and j.status not in ('draft','closed','cancelled') and m.status not in ('completed','closed','cancelled'));
end $$;
create function private.queue_client_workspace_email(p_org uuid,p_client uuid,p_kind text,p_source uuid,p_event text) returns void
language sql security definer set search_path='' as $$
 insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,client_id,kind,source_id,event_key)
 select p_org,m.user_id,lower(u.email),'client',p_client,p_kind,p_source,p_event from public.client_memberships m join auth.users u on u.id=m.user_id
 where m.operator_organization_id=p_org and m.client_organization_id=p_client and private.client_email_authorized(m.user_id,p_org,p_client,lower(u.email))
 on conflict(recipient_user,event_key) do nothing;
$$;
create function private.client_update_email_intent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='client_job_updates' then perform private.queue_client_workspace_email(new.operator_organization_id,new.client_organization_id,'client_update',new.id,'client-update:'||new.id::text);
 elsif tg_table_name='client_requests' then
  if tg_op='INSERT' or new.status is distinct from old.status then perform private.queue_client_workspace_email(new.operator_organization_id,new.client_organization_id,'client_booking',new.id,'client-booking:'||new.id::text||':'||new.version::text);end if;
  if tg_op='INSERT' then
   insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,member_id,recipient_role,kind,source_id,event_key)
   select new.operator_organization_id,m.user_id,lower(u.email),'staff',m.id,m.role::text,'staff_event',new.id,'staff-booking:'||new.id::text||':submitted'
    from public.organization_memberships m join auth.users u on u.id=m.user_id where m.organization_id=new.operator_organization_id and m.is_active and m.role::text in ('administrator','coordinator') and u.email_confirmed_at is not null
   on conflict(recipient_user,event_key) do nothing;
  end if;
 else
  if new.revoked_at is null and (tg_op='INSERT' or new.shared_at is distinct from old.shared_at or old.revoked_at is not null) then perform private.queue_client_workspace_email(new.operator_organization_id,new.client_organization_id,'client_document',new.id,'client-document:'||new.id::text||':'||extract(epoch from new.shared_at)::text);end if;
 end if;
 return new;
end $$;
create trigger client_milestone_email after insert on public.client_job_updates for each row execute function private.client_update_email_intent();
create trigger client_booking_email after insert or update on public.client_requests for each row execute function private.client_update_email_intent();
create trigger client_document_email after insert or update on public.client_document_shares for each row execute function private.client_update_email_intent();
create function private.driver_assignment_email_intent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.assignee_type='driver' and new.assignee_membership_id is not null and new.revoked_at is null and new.expires_at>now() then
  insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,member_id,recipient_role,kind,source_id,event_key)
  select new.organization_id,m.user_id,lower(u.email),'driver',m.id,'driver','driver_assignment',new.id,'driver-assignment:'||new.id::text
   from public.organization_memberships m join auth.users u on u.id=m.user_id where m.id=new.assignee_membership_id and m.organization_id=new.organization_id and m.is_active and m.role::text='driver' and u.email_confirmed_at is not null
  on conflict(recipient_user,event_key) do nothing;
 end if;
 return new;
end $$;
create trigger driver_assignment_email after insert or update of assignee_membership_id on public.movement_access for each row execute function private.driver_assignment_email_intent();
create function private.staff_workspace_email_intent() returns trigger language plpgsql security definer set search_path='' as $$
declare roles text[];
begin
 if new.event_type='driver.report_received' and new.metadata->>'kind' in ('problem','completion') then roles:=array['administrator','coordinator'];
 elsif new.event_type in ('outsourcing.create','outsourcing.revise') then roles:=array['director'];
 elsif new.event_type in ('outsourcing.approve','outsourcing.reject','outsourcing.request_changes') then roles:=array['administrator','coordinator'];
 elsif new.event_type in ('outsourcing.partner_accepted','outsourcing.partner_declined','outsourcing.update_partner','outsourcing.deactivate_partner','outsourcing.reactivate_partner') then roles:=array['administrator','director','coordinator'];
 else return new;end if;
 insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,member_id,recipient_role,kind,event_key)
 select new.organization_id,m.user_id,lower(u.email),'staff',m.id,m.role::text,'staff_event','staff:'||new.id::text
  from public.organization_memberships m join auth.users u on u.id=m.user_id where m.organization_id=new.organization_id and m.is_active and m.role::text=any(roles) and u.email_confirmed_at is not null
 on conflict(recipient_user,event_key) do nothing;
 return new;
end $$;
create trigger staff_workspace_email after insert on public.audit_events for each row execute function private.staff_workspace_email_intent();
create function public.claim_workspace_email(p_limit integer default 5) returns setof private.workspace_email_delivery language plpgsql security definer set search_path='' as $$
begin
 update private.workspace_email_delivery set status='review',lease_token=null,lease_until=null where status in ('pending','processing') and (first_attempt_at<now()-interval '23 hours' or(attempt_count>=8 and(status='pending' or lease_until<now())));
 return query with due as(select id from private.workspace_email_delivery where status in ('pending','processing') and next_attempt_at<=now() and(status='pending' or lease_until<now()) and attempt_count<8 order by created_at,id for update skip locked limit greatest(1,least(coalesce(p_limit,5),5)))
 update private.workspace_email_delivery d set status='processing',attempt_count=attempt_count+1,first_attempt_at=coalesce(first_attempt_at,now()),lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' from due where d.id=due.id returning d.*;
end $$;
create function public.workspace_email_payload(p_id uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d private.workspace_email_delivery;
begin
 select * into d from private.workspace_email_delivery where id=p_id and status='processing' and lease_token=p_lease and lease_until>now();if not found then raise exception 'Lease unavailable' using errcode='42501';end if;
 if not private.workspace_email_valid(d) then return jsonb_build_object('cancelled',true);end if;
 return jsonb_build_object('to',d.recipient_email,'workspace',d.workspace,'kind',d.kind);
end $$;
create function public.bind_workspace_email_body(p_id uuid,p_lease uuid,p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare d private.workspace_email_delivery;
begin
 select * into d from private.workspace_email_delivery where id=p_id and status='processing' and lease_token=p_lease and lease_until>now() for update;
 if not found or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or(d.body_hash is not null and d.body_hash<>p_hash) then return false;end if;
 update private.workspace_email_delivery set body_hash=p_hash where id=d.id;return true;
end $$;
create function public.finish_workspace_email(p_id uuid,p_lease uuid,p_sent boolean,p_provider_id text default null,p_permanent boolean default false,p_cancel boolean default false) returns boolean
language plpgsql security definer set search_path='' as $$
declare d private.workspace_email_delivery;
begin
 select * into d from private.workspace_email_delivery where id=p_id for update;if not found or d.status<>'processing' or d.lease_token is distinct from p_lease or d.lease_until<=now() then return false;end if;
 if p_sent and (nullif(trim(p_provider_id),'') is null or d.body_hash is null) then raise exception 'Confirmed body and provider receipt required' using errcode='22023';end if;
 update private.workspace_email_delivery set status=case when p_sent then 'sent' when p_cancel then 'cancelled' when p_permanent or attempt_count>=8 then 'review' else 'pending' end,
 provider_id=case when p_sent then p_provider_id else provider_id end,lease_token=null,lease_until=null,next_attempt_at=now()+interval '1 minute'*power(2,least(attempt_count,6)) where id=d.id;
 if p_sent then insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata) values(d.organization_id,'workspace.email_provider_accepted','workspace_email',d.id,jsonb_build_object('kind',d.kind,'provider_id',p_provider_id));end if;
 return true;
end $$;
revoke all on function private.client_email_authorized(uuid,uuid,uuid,text),private.workspace_email_valid(private.workspace_email_delivery),private.queue_client_workspace_email(uuid,uuid,text,uuid,text),private.client_update_email_intent(),private.driver_assignment_email_intent(),private.staff_workspace_email_intent() from public,anon,authenticated,service_role;
revoke all on function public.claim_workspace_email(integer),public.workspace_email_payload(uuid,uuid),public.bind_workspace_email_body(uuid,uuid,text),public.finish_workspace_email(uuid,uuid,boolean,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.claim_workspace_email(integer),public.workspace_email_payload(uuid,uuid),public.bind_workspace_email_body(uuid,uuid,text),public.finish_workspace_email(uuid,uuid,boolean,text,boolean,boolean) to service_role;
create function public.workspace_email_status(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;
begin
 a:=private.phase6_staff(p_actor);
 return jsonb_build_object('counts',(select jsonb_object_agg(status,n) from(select status,count(*) n from private.workspace_email_delivery where organization_id=a.organization_id group by status) x),
 'review',coalesce((select jsonb_agg(x) from(select id,kind,attempt_count,created_at from private.workspace_email_delivery where organization_id=a.organization_id and status='review' order by created_at desc limit 50)x),'[]'::jsonb));
end $$;
revoke all on function public.workspace_email_status(uuid) from public,anon,authenticated;
grant execute on function public.workspace_email_status(uuid) to service_role;
-- Withdrawing a source association also withdraws its client publication; history remains intact.
create function private.withdraw_unlinked_client_document() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or (new.organization_id,new.job_id,new.document_id) is distinct from (old.organization_id,old.job_id,old.document_id) then
  update public.client_document_shares set revoked_at=now() where operator_organization_id=old.organization_id and job_id=old.job_id and document_id=old.document_id and revoked_at is null;
 end if;
 return null;
end $$;
create trigger withdraw_unlinked_client_document after delete or update on public.operations_job_documents for each row execute function private.withdraw_unlinked_client_document();
revoke all on function private.withdraw_unlinked_client_document() from public,anon,authenticated,service_role;
