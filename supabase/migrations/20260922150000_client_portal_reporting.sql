-- Phase 5: client-safe operational projections. Internal job records remain staff-only.
alter table public.operations_jobs add column client_organization_id uuid;
alter table public.operations_jobs add constraint operations_jobs_client_org_fk
  foreign key (organization_id, client_organization_id)
  references public.client_organizations(operator_organization_id,id) on delete restrict;
create index operations_jobs_client_idx on public.operations_jobs (organization_id,client_organization_id) where client_organization_id is not null;

create table public.client_requests (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  client_organization_id uuid not null,
  submitted_by uuid not null references auth.users(id),
  reference text not null check (length(trim(reference)) between 1 and 120),
  details text not null check (length(trim(details)) between 10 and 2000),
  status text not null default 'submitted' check (status in ('submitted','under_review','accepted','declined')),
  job_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(operator_organization_id,id),
  foreign key(operator_organization_id,client_organization_id) references public.client_organizations(operator_organization_id,id),
  foreign key(operator_organization_id,job_id) references public.operations_jobs(organization_id,id)
);
create index client_requests_org_idx on public.client_requests(client_organization_id,created_at desc);

create table public.client_job_updates (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  client_organization_id uuid not null,
  job_id uuid not null,
  label text not null check (length(trim(label)) between 2 and 160),
  occurred_at timestamptz,
  confirmed_eta_at timestamptz,
  eta_confirmed_by uuid,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key(operator_organization_id,client_organization_id) references public.client_organizations(operator_organization_id,id),
  foreign key(operator_organization_id,job_id) references public.operations_jobs(organization_id,id),
  foreign key(operator_organization_id,created_by) references public.organization_memberships(organization_id,id),
  foreign key(operator_organization_id,eta_confirmed_by) references public.organization_memberships(organization_id,id),
  check ((confirmed_eta_at is null) = (eta_confirmed_by is null))
);
create index client_job_updates_job_idx on public.client_job_updates(job_id,created_at desc);

-- The foundation used this name for shipment-level shares. Retain historical
-- records in an unexposed schema before introducing job-level shares.
do $$ begin
  if to_regclass('public.client_document_shares') is not null then
    alter table public.client_document_shares set schema private;
    revoke all on private.client_document_shares from anon, authenticated;
  end if;
end $$;

create table public.client_document_shares (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  client_organization_id uuid not null,
  job_id uuid not null,
  document_id uuid not null,
  display_name text not null check (length(trim(display_name)) between 1 and 160),
  shared_by uuid not null,
  shared_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique(client_organization_id,document_id),
  foreign key(operator_organization_id,client_organization_id) references public.client_organizations(operator_organization_id,id),
  foreign key(operator_organization_id,job_id) references public.operations_jobs(organization_id,id),
  foreign key(operator_organization_id,document_id) references public.source_documents(organization_id,id),
  foreign key(operator_organization_id,shared_by) references public.organization_memberships(organization_id,id)
);

alter table public.client_requests enable row level security;
alter table public.client_job_updates enable row level security;
alter table public.client_document_shares enable row level security;
revoke all on public.client_requests, public.client_job_updates, public.client_document_shares from anon,authenticated;
grant all on public.client_requests, public.client_job_updates, public.client_document_shares to service_role;

-- A job can only be linked to an active client organisation of its operator.
create or replace function private.check_operations_client_link() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.client_organization_id is not null and not exists (
   select 1 from public.client_organizations c where c.id=new.client_organization_id
     and c.operator_organization_id=new.organization_id and c.is_active
 ) then raise exception 'Active client organisation required' using errcode='23514'; end if;
 return new;
end $$;
create trigger operations_client_link before insert or update of client_organization_id on public.operations_jobs
for each row execute function private.check_operations_client_link();

create or replace function public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships%rowtype; job public.operations_jobs%rowtype;
  client_id uuid; result_id uuid; doc public.source_documents%rowtype;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('administrator','director_manager','operations_controller','coordinator','portal_admin','staff');
  if not found or actor.user_id <> auth.uid() then raise exception 'Staff access required' using errcode='42501'; end if;
  if command = 'link_job' then
    select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid and organization_id=actor.organization_id for update;
    if not found or job.status = 'draft' then raise exception 'Accepted job required' using errcode='P0002'; end if;
    client_id := (payload->>'clientId')::uuid;
    if not exists(select 1 from public.client_organizations where id=client_id and operator_organization_id=actor.organization_id and is_active)
      then raise exception 'Client unavailable' using errcode='P0002'; end if;
    update public.operations_jobs set client_organization_id=client_id where id=job.id;
    if nullif(payload->>'requestId','') is not null then
      update public.client_requests set status='accepted',job_id=job.id,updated_at=now()
      where id=(payload->>'requestId')::uuid and operator_organization_id=actor.organization_id
        and client_organization_id=client_id and status in ('submitted','under_review');
      if not found then raise exception 'Request unavailable' using errcode='P0002'; end if;
    end if;
    result_id := job.id;
  elsif command in ('milestone','share','revoke_share') then
    select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid and organization_id=actor.organization_id
      and client_organization_id is not null and status <> 'draft' for update;
    if not found then raise exception 'Linked accepted job required' using errcode='P0002'; end if;
    client_id := job.client_organization_id;
    if command = 'milestone' then
      if length(trim(coalesce(payload->>'label',''))) not between 2 and 160 then raise exception 'Invalid milestone'; end if;
      insert into public.client_job_updates(operator_organization_id,client_organization_id,job_id,label,occurred_at,confirmed_eta_at,eta_confirmed_by,created_by)
      values(actor.organization_id,client_id,job.id,trim(payload->>'label'),nullif(payload->>'occurredAt','')::timestamptz,
        nullif(payload->>'confirmedEtaAt','')::timestamptz,
        case when nullif(payload->>'confirmedEtaAt','') is null then null else actor.id end,actor.id) returning id into result_id;
    elsif command = 'share' then
      select * into doc from public.source_documents where id=(payload->>'documentId')::uuid and organization_id=actor.organization_id
        and status='verified' and scan_status='clean';
      if not found then raise exception 'Verified clean document required' using errcode='P0002'; end if;
      if length(trim(coalesce(payload->>'displayName',''))) not between 1 and 160 then raise exception 'Invalid display name'; end if;
      insert into public.client_document_shares(operator_organization_id,client_organization_id,job_id,document_id,display_name,shared_by)
      values(actor.organization_id,client_id,job.id,doc.id,trim(payload->>'displayName'),actor.id)
      on conflict(client_organization_id,document_id) do update set revoked_at=null,display_name=excluded.display_name,
        shared_by=excluded.shared_by,shared_at=now(),job_id=excluded.job_id returning id into result_id;
    else
      update public.client_document_shares set revoked_at=now() where id=(payload->>'shareId')::uuid
        and operator_organization_id=actor.organization_id and client_organization_id=client_id and job_id=job.id
        and revoked_at is null returning id into result_id;
      if result_id is null then raise exception 'Share unavailable' using errcode='P0002'; end if;
    end if;
  else raise exception 'Unknown command'; end if;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(actor.organization_id,actor.user_id,actor.id,'client.'||command,'client_publication',result_id,payload);
  return result_id;
end $$;
revoke all on function public.command_client_publication(uuid,text,jsonb) from public,anon;
grant execute on function public.command_client_publication(uuid,text,jsonb) to authenticated;
