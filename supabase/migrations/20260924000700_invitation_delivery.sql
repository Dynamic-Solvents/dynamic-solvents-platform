-- Service-only, leased staff invitation delivery. Token hashes are removed after acceptance,
-- terminal failure, supersession, or expiry; they are never exposed through browser policies.
create table public.staff_invitation_delivery (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  canonical_email text not null,
  requested_role public.portal_role not null,
  invited_user_id uuid not null references auth.users(id) on delete restrict,
  account_confirmed boolean not null,
  token_hash text,
  link_type text check (link_type in ('invite', 'recovery')),
  delivery_status text not null default 'queued' check (delivery_status in ('queued','processing','failed','accepted','dead_letter','expired','superseded')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 hour',
  lease_token uuid,
  lease_until timestamptz,
  provider_id text,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check (account_confirmed or (token_hash is not null or delivery_status in ('accepted','dead_letter','expired','superseded')))
);
create index staff_invitation_delivery_due_idx on public.staff_invitation_delivery(available_at,created_at)
  where delivery_status in ('queued','failed','processing');
alter table public.staff_invitation_delivery enable row level security;
revoke all on public.staff_invitation_delivery from public, anon, authenticated;
grant select on public.staff_invitation_delivery to service_role;

create function public.grant_and_queue_staff_invitation(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_account_confirmed boolean, p_request_id uuid, p_token_hash text, p_link_type text
) returns void language plpgsql security definer set search_path = '' as $$
declare org_id uuid; prior public.staff_invitation_delivery%rowtype;
begin
  if p_request_id is null or p_user is null or p_account_confirmed is null or
     (not p_account_confirmed and (p_token_hash is null or length(p_token_hash) > 2048 or p_link_type not in ('invite','recovery'))) or
     (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) then
    raise exception 'Invalid invitation delivery' using errcode = '22023';
  end if;
  select organization_id into org_id from public.organization_memberships
    where id = p_actor and is_active and role::text in ('portal_admin','administrator');
  if org_id is null then raise exception 'Administrator access required' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = org_id for update;
  select * into prior from public.staff_invitation_delivery where request_id = p_request_id;
  if found then
    if prior.organization_id <> org_id or prior.canonical_email <> p_email or
       prior.requested_role <> p_role or prior.invited_user_id <> p_user then
      raise exception 'Request ID conflict' using errcode = '23505';
    end if;
    return;
  end if;
  perform public.grant_staff_membership(p_actor,p_user,p_email,p_role,p_account_confirmed,p_request_id);
  update public.staff_invitation_delivery set delivery_status='superseded',token_hash=null,
    lease_token=null,lease_until=null where organization_id=org_id and canonical_email=p_email
    and delivery_status in ('queued','processing','failed');
  insert into public.staff_invitation_delivery
    (request_id,organization_id,canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type)
  values (p_request_id,org_id,p_email,p_role,p_user,p_account_confirmed,p_token_hash,p_link_type);
end; $$;

create function public.claim_staff_invitation_delivery(p_limit integer default 4)
returns table(id uuid, request_id uuid, canonical_email text, account_confirmed boolean,
  token_hash text, link_type text, lease_token uuid)
language plpgsql security definer set search_path = '' as $$
begin
  update public.staff_invitation_delivery d set delivery_status='expired',token_hash=null,
    lease_token=null,lease_until=null
  where d.delivery_status in ('queued','failed','processing') and
    (d.expires_at <= now() or not exists (select 1 from public.staff_invitations i
      where i.organization_id=d.organization_id and i.canonical_email=d.canonical_email
      and i.invited_user_id=d.invited_user_id and
      (d.account_confirmed and i.status='accepted' or not d.account_confirmed and i.status='pending')));
  return query
  with due as (
    select d.id from public.staff_invitation_delivery d
    where (d.delivery_status in ('queued','failed') and d.available_at <= now()) or
      (d.delivery_status='processing' and d.lease_until < now())
    order by d.available_at,d.created_at for update skip locked
    limit least(greatest(coalesce(p_limit,4),1),4)
  ), claimed as (
    update public.staff_invitation_delivery d
    set delivery_status='processing',attempts=d.attempts+1,
      lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes'
    from due where d.id=due.id
    returning d.id,d.request_id,d.canonical_email,d.account_confirmed,d.token_hash,d.link_type,d.lease_token
  ) select c.id,c.request_id,c.canonical_email,c.account_confirmed,c.token_hash,c.link_type,c.lease_token from claimed c;
end; $$;

create function public.finish_staff_invitation_delivery(p_id uuid,p_token uuid,p_accepted boolean,p_provider_id text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.staff_invitation_delivery
  set delivery_status=case when p_accepted then 'accepted' when attempts>=8 or expires_at<=now() then 'dead_letter' else 'failed' end,
    available_at=case when p_accepted then available_at else now()+make_interval(mins=>least(30,(2^least(attempts,5))::integer)) end,
    accepted_at=case when p_accepted then now() else accepted_at end,
    provider_id=case when p_accepted then left(p_provider_id,256) else provider_id end,
    token_hash=case when p_accepted or attempts>=8 or expires_at<=now() then null else token_hash end,
    lease_token=null,lease_until=null
  where id=p_id and lease_token=p_token and delivery_status='processing' and lease_until>now();
  if not found then raise exception 'Invitation delivery lease expired'; end if;
end; $$;

revoke all on function public.grant_and_queue_staff_invitation(uuid,uuid,text,public.portal_role,boolean,uuid,text,text),
  public.claim_staff_invitation_delivery(integer),public.finish_staff_invitation_delivery(uuid,uuid,boolean,text)
  from public,anon,authenticated;
grant execute on function public.grant_and_queue_staff_invitation(uuid,uuid,text,public.portal_role,boolean,uuid,text,text),
  public.claim_staff_invitation_delivery(integer),public.finish_staff_invitation_delivery(uuid,uuid,boolean,text)
  to service_role;
