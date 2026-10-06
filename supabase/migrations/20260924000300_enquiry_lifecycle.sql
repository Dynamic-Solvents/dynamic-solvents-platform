-- Enquiry ownership, controlled lifecycle, and separately leased triage reminders.
-- Public intake binds an organization supplied by the server; legacy rows are
-- visible only when an unambiguous Dynamic Solvents organization exists.
alter table public.enquiries
  add column organization_id uuid references public.organizations(id) on delete restrict,
  add column payload_fingerprint text;
do $$ declare v_id uuid; begin
  select id into v_id from public.organizations where slug = 'dynamic-solvents';
  if v_id is not null then
    update public.enquiries set organization_id = v_id where organization_id is null;
  end if;
end $$;
alter table public.enquiries
  add column status text not null default 'new' check (status in ('new','assigned','in_progress','awaiting_customer','closed')),
  add column outcome text check (outcome in ('converted','declined','spam','resolved')),
  add column assigned_membership_id uuid,
  add column followup_at timestamptz,
  add column version integer not null default 1 check (version > 0),
  add column linked_job_id uuid,
  add column conversion_key uuid,
  add column conversion_payload jsonb,
  add column updated_at timestamptz not null default now(),
  add constraint enquiry_assignment_org_fk foreign key (organization_id, assigned_membership_id)
    references public.organization_memberships(organization_id,id) on delete restrict,
  add constraint enquiry_job_org_fk foreign key (organization_id, linked_job_id)
    references public.operations_jobs(organization_id,id) on delete restrict,
  add constraint enquiry_assignment_followup check (assigned_membership_id is null or followup_at is not null),
  add constraint enquiry_closed_outcome check ((status = 'closed') = (outcome is not null)),
  add constraint enquiry_converted_job check (outcome <> 'converted' or linked_job_id is not null);
create index enquiries_org_queue_idx on public.enquiries(organization_id,status,created_at desc);
create index enquiries_assignee_idx on public.enquiries(organization_id,assigned_membership_id,followup_at);

create table public.enquiry_history (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  enquiry_id uuid not null references public.enquiries(id) on delete restrict,
  actor_membership_id uuid not null,
  action text not null,
  note text,
  before_state jsonb not null,
  after_state jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);
create index enquiry_history_enquiry_idx on public.enquiry_history(enquiry_id,created_at,id);
alter table public.enquiry_history enable row level security;
revoke all on public.enquiry_history from anon, authenticated;
grant select on public.enquiry_history to authenticated;

drop policy if exists enquiries_staff_read on public.enquiries;
create policy enquiries_scoped_read on public.enquiries for select to authenticated using (
  organization_id is not null and (
    private.has_org_role(organization_id,array['administrator','portal_admin','director_manager']::public.portal_role[])
    or exists (select 1 from public.organization_memberships m where m.id=assigned_membership_id
      and m.organization_id=enquiries.organization_id and m.user_id=auth.uid() and m.is_active)
  )
);
create policy enquiry_history_scoped_read on public.enquiry_history for select to authenticated using (
  exists (select 1 from public.enquiries e where e.id=enquiry_id and e.organization_id=enquiry_history.organization_id)
);

-- Remove the service-only predecessor so it cannot create unbound rows.
drop function if exists public.submit_public_enquiry(jsonb,text,text,jsonb);
drop function if exists public.submit_public_enquiry(jsonb,text,jsonb);
create function public.submit_public_enquiry(p_enquiry jsonb,p_ip_hash text,p_payload_fingerprint text,p_notification jsonb,p_organization_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_recent integer; v_existing_fingerprint text; v_existing_org uuid; v_outbox_status text;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}$' or p_payload_fingerprint !~ '^[0-9a-f]{64}$'
    or not exists(select 1 from public.organizations where id=p_organization_id)
  then raise exception 'invalid request'; end if;
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));
  select count(*) into v_recent from public.enquiry_rate_limit_attempts where ip_hash=p_ip_hash and attempted_at>=now()-interval '1 hour';
  if v_recent>=5 then return jsonb_build_object('rate_limited',true); end if;
  insert into public.enquiry_rate_limit_attempts(ip_hash) values(p_ip_hash);
  if p_enquiry->>'kind' not in ('contact','quote')
    or length(trim(coalesce(p_enquiry->>'name',''))) not between 2 and 120
    or coalesce(p_enquiry->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(coalesce(p_enquiry->>'message','')) not between 1 and 4000
    or coalesce(p_notification->>'to','') <> 'info@dynamicsolvents.co.za'
    or coalesce(p_notification->>'template','') <> 'new-public-enquiry'
  then raise exception 'invalid request'; end if;
  insert into public.enquiries(organization_id,idempotency_key,payload_fingerprint,kind,name,email,company,phone,subject,message,details)
  values(p_organization_id,(p_enquiry->>'idempotencyKey')::uuid,p_payload_fingerprint,(p_enquiry->>'kind')::public.enquiry_kind,
    trim(p_enquiry->>'name'),lower(trim(p_enquiry->>'email')),nullif(trim(p_enquiry->>'company'),''),nullif(trim(p_enquiry->>'phone'),''),
    left(p_enquiry->>'subject',160),p_enquiry->>'message',coalesce(p_enquiry->'details','{}'::jsonb))
  on conflict(idempotency_key) do nothing returning id into v_id;
  if v_id is null then
    select id,payload_fingerprint,organization_id into v_id,v_existing_fingerprint,v_existing_org
      from public.enquiries where idempotency_key=(p_enquiry->>'idempotencyKey')::uuid;
    if v_id is null then raise exception 'invalid request'; end if;
    if v_existing_fingerprint is distinct from p_payload_fingerprint or v_existing_org is distinct from p_organization_id then
      return jsonb_build_object('rate_limited',false,'idempotency_conflict',true);
    end if;
  end if;
  insert into public.enquiry_notification_outbox(enquiry_id,recipient,template)
  values(v_id,p_notification->>'to',p_notification->>'template') on conflict(enquiry_id) do nothing;
  select status into v_outbox_status from public.enquiry_notification_outbox where enquiry_id=v_id;
  return jsonb_build_object('rate_limited',false,'accepted',true,'enquiry_id',v_id,
    'status',case when v_outbox_status in ('pending','processing') then 'queued' else v_outbox_status end);
end $$;
revoke all on function public.submit_public_enquiry(jsonb,text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.submit_public_enquiry(jsonb,text,text,jsonb,uuid) to service_role;

-- Named owner roles are configuration, not inferred from email addresses.
create table public.enquiry_triage_config (
  organization_id uuid primary key references public.organizations(id) on delete restrict,
  primary_membership_id uuid not null,
  backup_membership_id uuid not null,
  cover_membership_id uuid,
  cover_from timestamptz,
  cover_until timestamptz,
  enabled boolean not null default false,
  calendar_covered_from date,
  calendar_covered_until date,
  check(primary_membership_id<>backup_membership_id),
  check(cover_membership_id is null or (cover_from is not null and cover_until>cover_from)),
  check((calendar_covered_from is null and calendar_covered_until is null) or calendar_covered_until>=calendar_covered_from),
  foreign key(organization_id,primary_membership_id) references public.organization_memberships(organization_id,id),
  foreign key(organization_id,backup_membership_id) references public.organization_memberships(organization_id,id),
  foreign key(organization_id,cover_membership_id) references public.organization_memberships(organization_id,id)
);
create table public.enquiry_public_holidays (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  holiday_date date not null,
  label text not null,
  primary key(organization_id,holiday_date)
);
alter table public.enquiry_triage_config enable row level security;
alter table public.enquiry_public_holidays enable row level security;
revoke all on public.enquiry_triage_config,public.enquiry_public_holidays from anon,authenticated;

create function public.enquiry_business_due(p_organization_id uuid,p_start timestamptz)
returns timestamptz language plpgsql stable security definer set search_path='' as $$
declare v_config public.enquiry_triage_config%rowtype; v_cursor timestamptz; v_local timestamp; v_minutes integer:=0; v_steps integer:=0;
begin
  select * into v_config from public.enquiry_triage_config where organization_id=p_organization_id and enabled;
  if not found then return null; end if;
  v_cursor:=p_start;
  while v_minutes<120 and v_steps<20160 loop
    v_local:=v_cursor at time zone 'Africa/Johannesburg';
    if v_local::date < v_config.calendar_covered_from or v_local::date > v_config.calendar_covered_until
      or v_config.calendar_covered_from is null then return null; end if;
    if extract(isodow from v_local)<6 and v_local::time>=time '08:00' and v_local::time<time '17:00'
      and not exists(select 1 from public.enquiry_public_holidays h where h.organization_id=p_organization_id and h.holiday_date=v_local::date)
    then v_minutes:=v_minutes+1; end if;
    v_cursor:=v_cursor+interval '1 minute'; v_steps:=v_steps+1;
  end loop;
  if v_minutes<120 then return null; end if;
  return v_cursor;
end $$;
revoke all on function public.enquiry_business_due(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.enquiry_business_due(uuid,timestamptz) to service_role;

create table public.enquiry_reminder_outbox (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete restrict,
  recipient_membership_id uuid not null,
  recipient_role text not null check(recipient_role in ('primary','backup','assignee')),
  status text not null default 'pending' check(status in ('pending','processing','sent','failed','dead_letter','cancelled')),
  attempts integer not null default 0 check(attempts between 0 and 8),
  due_at timestamptz not null,
  available_at timestamptz not null,
  lease_until timestamptz,
  lease_token uuid,
  last_error text,
  sent_at timestamptz,
  constraint enquiry_reminder_unique unique(enquiry_id,recipient_role,recipient_membership_id,due_at)
);
create index enquiry_reminder_due_idx on public.enquiry_reminder_outbox(available_at) where status in ('pending','failed','processing');
alter table public.enquiry_reminder_outbox enable row level security;
revoke all on public.enquiry_reminder_outbox from anon,authenticated;

create function public.claim_enquiry_reminders(p_limit integer default 20)
returns table(id uuid,enquiry_id uuid,organization_id uuid,recipient_membership_id uuid,kind text,lease_token uuid)
language plpgsql security definer set search_path='' as $$
begin
  -- Enqueue only once the named configuration and reviewed calendar cover the due time.
  insert into public.enquiry_reminder_outbox(enquiry_id,recipient_membership_id,recipient_role,due_at,available_at)
  select e.id,case v.role_name when 'primary' then c.primary_membership_id else c.backup_membership_id end,
    v.role_name, d.due_at,d.due_at
  from public.enquiries e join public.enquiry_triage_config c on c.organization_id=e.organization_id and c.enabled
  cross join lateral (select public.enquiry_business_due(e.organization_id,e.created_at) due_at) d
  cross join lateral (values('primary'),('backup')) v(role_name)
  where e.status='new' and e.assigned_membership_id is null and d.due_at is not null
  on conflict on constraint enquiry_reminder_unique do nothing;
  insert into public.enquiry_reminder_outbox(enquiry_id,recipient_membership_id,recipient_role,due_at,available_at)
  select e.id,e.assigned_membership_id,'assignee',e.followup_at,e.followup_at
    from public.enquiries e where e.status in ('assigned','in_progress','awaiting_customer')
      and e.assigned_membership_id is not null and e.followup_at is not null
  on conflict on constraint enquiry_reminder_unique do update
    set status='pending',available_at=excluded.available_at,lease_token=null,lease_until=null
    where enquiry_reminder_outbox.status='cancelled';
  return query
  with due as (
    select o.id from public.enquiry_reminder_outbox o join public.enquiries e on e.id=o.enquiry_id
    join public.enquiry_triage_config c on c.organization_id=e.organization_id and c.enabled
    where ((o.recipient_role in ('primary','backup') and e.status='new' and e.assigned_membership_id is null
        and o.recipient_membership_id=case o.recipient_role when 'primary' then c.primary_membership_id else c.backup_membership_id end)
      or (o.recipient_role='assignee' and e.status in ('assigned','in_progress','awaiting_customer')
        and e.assigned_membership_id=o.recipient_membership_id and e.followup_at=o.due_at))
      and ((o.status in ('pending','failed') and o.available_at<=now()) or (o.status='processing' and o.lease_until<now()))
    order by o.available_at for update of o skip locked limit least(greatest(coalesce(p_limit,20),1),20)
  ), claimed as (
    update public.enquiry_reminder_outbox o set status='processing',attempts=attempts+1,
      lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid()
    from due where o.id=due.id and o.attempts<8
    returning o.id,o.enquiry_id,o.recipient_membership_id,o.recipient_role,o.lease_token
  )
  select cl.id,cl.enquiry_id,e.organization_id,cl.recipient_membership_id,
    case when cl.recipient_role='assignee' then 'follow_up' else 'first_response' end,cl.lease_token
    from claimed cl join public.enquiries e on e.id=cl.enquiry_id;
end $$;
create function public.finish_enquiry_reminder(p_id uuid,p_token uuid,p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.enquiry_reminder_outbox set
    status=case when p_sent then 'sent' when attempts>=8 then 'dead_letter' else 'failed' end,
    available_at=case when p_sent then available_at else now()+make_interval(mins=>least(60,(2 ^ least(attempts,6))::integer)) end,
    sent_at=case when p_sent then now() else sent_at end,
    lease_until=null,lease_token=null,last_error=case when p_sent then null else 'Provider did not accept delivery.' end
  where id=p_id and lease_token=p_token and status='processing' and lease_until>now();
  if not found then raise exception 'enquiry reminder lease expired'; end if;
end $$;
revoke all on function public.claim_enquiry_reminders(integer),public.finish_enquiry_reminder(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.claim_enquiry_reminders(integer),public.finish_enquiry_reminder(uuid,uuid,boolean) to service_role;

create function public.command_enquiry(
  p_actor_membership_id uuid,p_enquiry_id uuid,p_expected_version integer,p_action text,
  p_assignee_id uuid default null,p_followup_at timestamptz default null,p_note text default null,
  p_outcome text default null,p_conversion_key uuid default null,p_job_input jsonb default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor public.organization_memberships%rowtype; v_enquiry public.enquiries%rowtype;
declare v_before jsonb; v_job jsonb; v_config public.enquiry_triage_config%rowtype;
declare v_admin boolean; v_cover boolean;
begin
  select * into v_actor from public.organization_memberships m where m.id=p_actor_membership_id and m.is_active;
  if not found then raise exception 'Staff membership required' using errcode='42501'; end if;
  select * into v_enquiry from public.enquiries e where e.id=p_enquiry_id and e.organization_id=v_actor.organization_id for update;
  if not found then raise exception 'Enquiry not found' using errcode='P0002'; end if;
  -- An identical conversion retry returns the existing linked draft without creating another.
  if p_action='convert' and v_enquiry.outcome='converted' and v_enquiry.conversion_key=p_conversion_key and p_conversion_key is not null then
    if v_enquiry.conversion_payload is distinct from jsonb_build_object('job',p_job_input,'note',trim(p_note)) then
      raise exception 'Conversion request changed' using errcode='23505'; end if;
    return to_jsonb(v_enquiry);
  end if;
  if v_enquiry.version<>p_expected_version then raise exception 'Enquiry version conflict' using errcode='40001'; end if;
  v_admin:=v_actor.role::text in ('administrator','portal_admin','director_manager');
  select * into v_config from public.enquiry_triage_config where organization_id=v_actor.organization_id;
  v_cover:=v_config.cover_membership_id=v_actor.id and now()>=v_config.cover_from and now()<v_config.cover_until;
  if p_action in ('assign','close','convert','reopen') and not (v_admin or v_cover) then
    raise exception 'Triage capability required' using errcode='42501'; end if;
  if p_action in ('note','progress','await_customer') and not (v_admin or v_cover or v_enquiry.assigned_membership_id=v_actor.id) then
    raise exception 'Enquiry assignment required' using errcode='42501'; end if;
  if p_note is not null and length(trim(p_note)) not between 1 and 4000 then raise exception 'Invalid note' using errcode='23514'; end if;
  if p_action in ('note','await_customer','close','reopen') and nullif(trim(coalesce(p_note,'')),'') is null then
    raise exception 'A note is required' using errcode='23514'; end if;
  v_before:=to_jsonb(v_enquiry);
  if p_action='assign' then
    if v_enquiry.status='closed' or p_followup_at is null or p_followup_at<=now() then
      raise exception 'A future follow-up is required' using errcode='23514'; end if;
    if not exists(select 1 from public.organization_memberships m where m.id=p_assignee_id and m.organization_id=v_actor.organization_id
      and m.is_active and m.role::text in ('administrator','portal_admin','director_manager','operations_controller','coordinator','staff')) then
      raise exception 'Active staff assignee required' using errcode='23514'; end if;
    update public.enquiries set assigned_membership_id=p_assignee_id,followup_at=p_followup_at,status='assigned',
      version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='note' then
    if v_enquiry.status='closed' then raise exception 'Enquiry closed' using errcode='23514'; end if;
    update public.enquiries set version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action in ('progress','await_customer') then
    if v_enquiry.assigned_membership_id is null or v_enquiry.status='closed' then raise exception 'Assignment required' using errcode='23514'; end if;
    if p_followup_at is null or p_followup_at<=now() then raise exception 'A future follow-up is required' using errcode='23514'; end if;
    update public.enquiries set status=case when p_action='progress' then 'in_progress' else 'awaiting_customer' end,
      followup_at=p_followup_at,version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='close' then
    if v_enquiry.status='closed' or p_outcome not in ('declined','spam','resolved') then
      raise exception 'Invalid closure outcome' using errcode='23514'; end if;
    update public.enquiries set status='closed',outcome=p_outcome,version=version+1,updated_at=now()
      where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='reopen' then
    if v_enquiry.status<>'closed' or v_enquiry.outcome='converted' or
      p_assignee_id is null or p_followup_at is null or p_followup_at<=now() or
      not exists(select 1 from public.organization_memberships m where m.id=p_assignee_id
        and m.organization_id=v_actor.organization_id and m.is_active and
        m.role::text in ('administrator','portal_admin','director_manager','operations_controller','coordinator','staff')) then
      raise exception 'Reopening requires an active assignee and future follow-up' using errcode='23514'; end if;
    update public.enquiries set status='assigned',outcome=null,assigned_membership_id=p_assignee_id,followup_at=p_followup_at,
      version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='convert' then
    if v_enquiry.status='closed' or v_enquiry.assigned_membership_id is null or p_conversion_key is null or p_job_input is null then
      raise exception 'Conversion requires assignment, key and job' using errcode='23514'; end if;
    if nullif(trim(coalesce(p_note,'')),'') is null then raise exception 'A conversion note is required' using errcode='23514'; end if;
    v_job:=public.create_operations_job(v_actor.id,p_job_input);
    update public.enquiries set status='closed',outcome='converted',linked_job_id=(v_job->>'id')::uuid,
      conversion_key=p_conversion_key,conversion_payload=jsonb_build_object('job',p_job_input,'note',trim(p_note)),
      version=version+1,updated_at=now()
      where id=v_enquiry.id returning * into v_enquiry;
  else raise exception 'Invalid enquiry action' using errcode='23514'; end if;
  update public.enquiry_reminder_outbox set status='cancelled',lease_token=null,lease_until=null
    where enquiry_id=v_enquiry.id and status in ('pending','failed','processing') and
      ((recipient_role in ('primary','backup') and (v_enquiry.status<>'new' or v_enquiry.assigned_membership_id is not null))
        or (recipient_role='assignee' and (v_enquiry.status='closed' or
          recipient_membership_id is distinct from v_enquiry.assigned_membership_id or due_at is distinct from v_enquiry.followup_at)));
  insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
    values(v_actor.organization_id,v_enquiry.id,v_actor.id,p_action,nullif(trim(p_note),''),v_before,to_jsonb(v_enquiry));
  return to_jsonb(v_enquiry);
end $$;
revoke all on function public.command_enquiry(uuid,uuid,integer,text,uuid,timestamptz,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.command_enquiry(uuid,uuid,integer,text,uuid,timestamptz,text,text,uuid,jsonb) to service_role;
