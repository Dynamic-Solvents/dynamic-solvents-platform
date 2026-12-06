-- Reserve Auth link generation; atomically grant/track/queue client access.
alter table private.submission_receipts drop constraint submission_receipts_operation_check;
alter table private.submission_receipts add constraint submission_receipts_operation_check check (
  operation in ('operations.job.create','operations.charge.record','client.request.create','client.publication','client.invitation'));

create table private.client_invitation_generation (
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid not null references auth.users(id), submission_id uuid not null,
  client_organization_id uuid not null, canonical_email text not null,
  requested_role public.client_membership_role not null, payload_fingerprint text not null,
  status text not null check(status in ('generating','queued','superseded')),
  lease_token uuid, lease_until timestamptz, created_at timestamptz not null default now(),
  primary key(organization_id,actor_user_id,submission_id),
  foreign key(organization_id,client_organization_id) references public.client_organizations(operator_organization_id,id)
);
create unique index client_invitation_generation_current_idx
  on private.client_invitation_generation(organization_id,client_organization_id,canonical_email) where status='generating';
alter table private.client_invitation_generation enable row level security;
revoke all on private.client_invitation_generation from public,anon,authenticated,service_role;

create table public.client_invitation_delivery (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null,
  actor_user_id uuid not null references auth.users(id), submission_id uuid not null,
  invitation_id uuid not null references public.client_invitations(id), client_organization_id uuid not null,
  canonical_email text not null, requested_role public.client_membership_role not null,
  invited_user_id uuid not null references auth.users(id), account_confirmed boolean not null,
  token_hash text, link_type text check(link_type in ('invite','recovery')),
  delivery_status text not null default 'queued' check(delivery_status in ('queued','processing','failed','accepted','dead_letter','expired','superseded')),
  attempts integer not null default 0, available_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '1 hour', lease_token uuid, lease_until timestamptz,
  provider_id text, accepted_at timestamptz, created_at timestamptz not null default now(),
  unique(organization_id,actor_user_id,submission_id),
  foreign key(organization_id,client_organization_id) references public.client_organizations(operator_organization_id,id),
  check(account_confirmed or token_hash is not null or delivery_status in ('accepted','dead_letter','expired','superseded'))
);
create index client_invitation_delivery_due_idx on public.client_invitation_delivery(available_at,created_at)
  where delivery_status in ('queued','failed','processing');
alter table public.client_invitation_delivery enable row level security;
revoke all on public.client_invitation_delivery from public,anon,authenticated;
grant select on public.client_invitation_delivery to service_role;

create function public.reserve_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,p_role public.client_membership_role)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; fingerprint text; replay jsonb; prior private.client_invitation_generation; token uuid;
begin
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','portal_admin');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  if p_email is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or p_role is null then
    raise exception 'Invalid client invitation' using errcode='PT400'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role',p_role));
  replay:=private.replay_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint);
  if replay is not null then return jsonb_build_object('state','replayed','result',replay); end if;
  if not exists(select 1 from public.client_organizations where id=p_client and operator_organization_id=actor.organization_id and is_active) then
    raise exception 'Client unavailable' using errcode='P0002'; end if;
  select * into prior from private.client_invitation_generation where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id for update;
  if found then
    if prior.payload_fingerprint<>fingerprint then raise exception 'Submission input conflict' using errcode='PT409'; end if;
    if prior.status='superseded' then raise exception 'Invitation superseded; start a new invitation' using errcode='PT410'; end if;
    if prior.lease_until>now() then return jsonb_build_object('state','busy'); end if;
  end if;
  if exists(select 1 from private.client_invitation_generation where organization_id=actor.organization_id
    and client_organization_id=p_client and canonical_email=p_email and status='generating' and lease_until>now()) then
    return jsonb_build_object('state','busy'); end if;
  update private.client_invitation_generation set status='superseded',lease_token=null,lease_until=null
    where organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and status='generating'
      and (actor_user_id<>actor.user_id or submission_id<>p_submission_id);
  token:=gen_random_uuid();
  insert into private.client_invitation_generation(organization_id,actor_user_id,submission_id,client_organization_id,canonical_email,requested_role,payload_fingerprint,status,lease_token,lease_until)
    values(actor.organization_id,actor.user_id,p_submission_id,p_client,p_email,p_role,fingerprint,'generating',token,now()+interval '2 minutes')
    on conflict(organization_id,actor_user_id,submission_id) do update set lease_token=excluded.lease_token,lease_until=excluded.lease_until;
  return jsonb_build_object('state','acquired','lease',token);
end; $$;

create function public.finalize_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,
  p_role public.client_membership_role,p_user uuid,p_account_confirmed boolean,p_token_hash text,p_link_type text,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; generation private.client_invitation_generation; fingerprint text; replay jsonb; invitation_id uuid;
begin
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','portal_admin');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role',p_role));
  replay:=private.replay_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  select * into generation from private.client_invitation_generation where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id and payload_fingerprint=fingerprint
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  if not exists(select 1 from public.client_organizations where id=p_client and operator_organization_id=actor.organization_id and is_active) then
    raise exception 'Client unavailable' using errcode='P0002'; end if;
  if p_account_confirmed is null or not exists(select 1 from auth.users where id=p_user and lower(trim(email))=p_email
      and (not p_account_confirmed or email_confirmed_at is not null)) or
    (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) or
    (not p_account_confirmed and (p_token_hash is null or length(p_token_hash) not between 1 and 2048 or p_link_type not in ('invite','recovery'))) then
    raise exception 'Invalid Auth invitation identity' using errcode='PT400'; end if;
  update public.client_invitations set status='revoked',revoked_at=now()
    where operator_organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and status='pending';
  insert into public.client_invitations(operator_organization_id,client_organization_id,canonical_email,requested_role,status,
    idempotency_key,invited_by_membership_id,expires_at,accepted_user_id,accepted_at)
    values(actor.organization_id,p_client,p_email,p_role,case when p_account_confirmed then 'accepted'::public.invitation_status else 'pending'::public.invitation_status end,
      'submission:'||actor.user_id::text||':'||p_submission_id::text,actor.id,now()+interval '1 hour',
      case when p_account_confirmed then p_user end,case when p_account_confirmed then now() end) returning id into invitation_id;
  -- Pending entitlements are gated by verified email/password setup in
  -- accept_client_invitation/getClientScope; revocation always remains effective.
  insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role,is_active,revoked_at)
    values(actor.organization_id,p_client,p_user,p_role,true,null)
    on conflict(client_organization_id,user_id) do update set role=excluded.role,is_active=true,revoked_at=null;
  update public.client_invitation_delivery set delivery_status='superseded',token_hash=null,lease_token=null,lease_until=null
    where organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and delivery_status in ('queued','failed','processing');
  insert into public.client_invitation_delivery(organization_id,actor_user_id,submission_id,invitation_id,client_organization_id,
    canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type)
    values(actor.organization_id,actor.user_id,p_submission_id,invitation_id,p_client,p_email,p_role,p_user,p_account_confirmed,p_token_hash,p_link_type);
  update private.client_invitation_generation set status='queued',lease_token=null,lease_until=null where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,after_state)
    values(actor.organization_id,actor.user_id,actor.id,'client.invitation_queued','client_invitation',invitation_id,p_submission_id,
      jsonb_build_object('client_id',p_client,'role',p_role,'account_confirmed',p_account_confirmed));
  return private.complete_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint,
    jsonb_build_object('invited',true,'id',invitation_id,'status',case when p_account_confirmed then 'active' else 'pending' end,'deliveryStatus','queued'));
end; $$;

create function public.accept_client_invitation()
returns integer language plpgsql security definer set search_path='' as $$
declare authenticated_user auth.users; accepted_count integer;
begin
  select * into authenticated_user from auth.users where id=auth.uid() and email_confirmed_at is not null and coalesce(encrypted_password,'')<>'';
  if not found then raise exception 'Verified email and password setup required' using errcode='42501'; end if;
  with accepted as (update public.client_invitations invitation set status='accepted',accepted_at=now(),accepted_user_id=authenticated_user.id
    where invitation.canonical_email=lower(authenticated_user.email) and invitation.status='pending' and invitation.expires_at>now()
    and exists(select 1 from public.client_memberships member join public.client_organizations client
      on client.id=member.client_organization_id and client.operator_organization_id=member.operator_organization_id
      where member.client_organization_id=invitation.client_organization_id and member.operator_organization_id=invitation.operator_organization_id
      and member.user_id=authenticated_user.id and member.is_active and member.revoked_at is null and client.is_active)
    returning invitation.id,invitation.operator_organization_id,invitation.client_organization_id)
  insert into public.audit_events(organization_id,actor_user_id,event_type,entity_type,entity_id,after_state)
    select accepted.operator_organization_id,authenticated_user.id,'client.invitation_accepted','client_invitation',accepted.id,
      jsonb_build_object('client_id',accepted.client_organization_id) from accepted;
  -- Concurrent callback/workspace reads may have already accepted this intent.
  -- Return currently authorized acceptances, without reviving expired/revoked ones.
  select count(*)::integer into accepted_count from public.client_invitations invitation
    where invitation.accepted_user_id=authenticated_user.id and invitation.status='accepted'
    and invitation.canonical_email=lower(authenticated_user.email)
    and exists(select 1 from public.client_memberships member join public.client_organizations client
      on client.id=member.client_organization_id and client.operator_organization_id=member.operator_organization_id
      where member.client_organization_id=invitation.client_organization_id and member.operator_organization_id=invitation.operator_organization_id
      and member.user_id=authenticated_user.id and member.is_active and member.revoked_at is null and client.is_active)
    and not exists(select 1 from public.client_invitations newer
      where newer.client_organization_id=invitation.client_organization_id and newer.canonical_email=invitation.canonical_email
      and newer.created_at>invitation.created_at);
  return accepted_count;
end; $$;

-- Existing shipment projections also use this helper. A pending entitlement
-- must not expose them before the authenticated acceptance transaction.
create or replace function private.has_active_client_membership(requested_client_organization_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(
    select 1 from public.client_memberships member
    join public.client_organizations client on client.id=member.client_organization_id and client.operator_organization_id=member.operator_organization_id
    join auth.users account on account.id=member.user_id
    left join lateral(select invitation.status,invitation.accepted_user_id from public.client_invitations invitation
      where invitation.client_organization_id=member.client_organization_id and invitation.operator_organization_id=member.operator_organization_id
        and (invitation.canonical_email=lower(trim(account.email)) or exists(
          select 1 from public.client_invitation_delivery delivery where delivery.invitation_id=invitation.id and delivery.invited_user_id=member.user_id))
      order by invitation.created_at desc limit 1) latest on true
    where member.client_organization_id=requested_client_organization_id and member.user_id=auth.uid()
      and member.is_active and member.revoked_at is null and client.is_active
      and (latest.status is null or latest.status='accepted' and latest.accepted_user_id=member.user_id));
$$;
drop policy client_memberships_self_read on public.client_memberships;
create policy client_memberships_self_read on public.client_memberships for select to authenticated
  using(user_id=auth.uid() and private.has_active_client_membership(client_organization_id));

create function private.client_invitation_delivery_current(delivery public.client_invitation_delivery)
returns boolean language sql stable set search_path='' as $$
  select delivery.expires_at>now() and exists(select 1 from public.client_invitations invitation
    join public.client_memberships member on member.operator_organization_id=invitation.operator_organization_id and member.client_organization_id=invitation.client_organization_id
    join public.client_organizations client on client.operator_organization_id=member.operator_organization_id and client.id=member.client_organization_id
    where invitation.id=delivery.invitation_id and invitation.expires_at>now() and member.user_id=delivery.invited_user_id
      and member.is_active and member.revoked_at is null and member.role=delivery.requested_role and client.is_active
      and (delivery.account_confirmed and invitation.status='accepted' or not delivery.account_confirmed and invitation.status='pending'));
$$;

create function public.claim_client_invitation_delivery(p_limit integer default 4)
returns table(id uuid,submission_id uuid,canonical_email text,account_confirmed boolean,token_hash text,link_type text,lease_token uuid)
language plpgsql security definer set search_path='' as $$
begin
  update public.client_invitation_delivery d set delivery_status='expired',token_hash=null,lease_token=null,lease_until=null
    where delivery_status in ('queued','failed','processing') and not private.client_invitation_delivery_current(d);
  return query with due as (
    select d.id from public.client_invitation_delivery d where private.client_invitation_delivery_current(d)
      and ((d.delivery_status in ('queued','failed') and d.available_at<=now()) or (d.delivery_status='processing' and d.lease_until<now()))
      order by d.available_at,d.created_at for update skip locked limit least(greatest(coalesce(p_limit,4),1),4)
  ), claimed as (
    update public.client_invitation_delivery d set delivery_status='processing',attempts=d.attempts+1,
      lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes' from due where d.id=due.id
      returning d.id,d.submission_id,d.canonical_email,d.account_confirmed,d.token_hash,d.link_type,d.lease_token
  ) select * from claimed;
end; $$;

create function public.validate_client_invitation_delivery(p_id uuid,p_token uuid)
returns boolean language sql security definer set search_path='' as $$
  select exists(select 1 from public.client_invitation_delivery d where d.id=p_id and d.lease_token=p_token
    and d.delivery_status='processing' and d.lease_until>now() and private.client_invitation_delivery_current(d));
$$;

create function public.finish_client_invitation_delivery(p_id uuid,p_token uuid,p_accepted boolean,p_provider_id text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare delivery public.client_invitation_delivery;
begin
  select * into delivery from public.client_invitation_delivery where id=p_id and lease_token=p_token
    and delivery_status='processing' and lease_until>now() for update;
  if not found then raise exception 'Invitation delivery lease expired' using errcode='40001'; end if;
  -- Hold the current entitlement while recording provider acceptance, so a
  -- concurrent revocation cannot pass between validation and this state write.
  perform 1 from public.client_memberships member join public.client_organizations client
    on client.id=member.client_organization_id and client.operator_organization_id=member.operator_organization_id
    where member.client_organization_id=delivery.client_organization_id and member.operator_organization_id=delivery.organization_id
      and member.user_id=delivery.invited_user_id for share of member,client;
  perform 1 from public.client_invitations invitation where invitation.id=delivery.invitation_id for share;
  if not private.client_invitation_delivery_current(delivery) then
    update public.client_invitation_delivery set delivery_status='expired',token_hash=null,lease_token=null,lease_until=null where id=p_id;
    return false;
  end if;
  update public.client_invitation_delivery set
    delivery_status=case when p_accepted then 'accepted' when attempts>=8 then 'dead_letter' else 'failed' end,
    accepted_at=case when p_accepted then now() else accepted_at end,
    provider_id=case when p_accepted then left(p_provider_id,256) else provider_id end,
    available_at=case when p_accepted then available_at else now()+make_interval(mins=>least(30,(2^least(attempts,5))::integer)) end,
    token_hash=case when p_accepted or attempts>=8 then null else token_hash end,lease_token=null,lease_until=null where id=p_id;
  return true;
end; $$;

revoke all on function private.client_invitation_delivery_current(public.client_invitation_delivery) from public,anon,authenticated,service_role;
revoke all on function public.reserve_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role),
  public.finalize_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role,uuid,boolean,text,text,uuid),
  public.claim_client_invitation_delivery(integer),public.validate_client_invitation_delivery(uuid,uuid),public.finish_client_invitation_delivery(uuid,uuid,boolean,text)
  from public,anon,authenticated;
grant execute on function public.reserve_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role),
  public.finalize_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role,uuid,boolean,text,text,uuid),
  public.claim_client_invitation_delivery(integer),public.validate_client_invitation_delivery(uuid,uuid),public.finish_client_invitation_delivery(uuid,uuid,boolean,text) to service_role;
revoke all on function public.accept_client_invitation() from public,anon,service_role;
grant execute on function public.accept_client_invitation() to authenticated;
