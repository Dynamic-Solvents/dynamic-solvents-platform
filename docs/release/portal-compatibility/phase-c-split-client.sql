-- Phase C split invitation rehearsal, archived synthetic PGlite only.
-- External/driver role values and routines remain unchanged. Always roll back.
LOCK TABLE public.organization_memberships,public.staff_invitations,public.invitation_generation,
  public.staff_invitation_delivery,private.client_invitation_generation,public.client_invitation_delivery,
  public.client_invitations,public.client_memberships,private.submission_receipts IN SHARE ROW EXCLUSIVE MODE;
DO $split_gate$
BEGIN
  IF EXISTS(SELECT FROM public.invitation_generation WHERE status='generating' OR lease_token IS NOT NULL OR lease_until IS NOT NULL)
     OR EXISTS(SELECT FROM private.client_invitation_generation WHERE status='generating' OR lease_token IS NOT NULL OR lease_until IS NOT NULL)
     OR EXISTS(SELECT FROM public.invitation_generation g WHERE g.status='queued'
          AND NOT EXISTS (SELECT FROM public.staff_invitation_delivery d
            WHERE (d.organization_id,d.request_id,d.canonical_email,d.requested_role)
              =(g.organization_id,g.request_id,g.canonical_email,g.requested_role)))
     OR EXISTS(SELECT FROM private.client_invitation_generation g WHERE g.status='queued'
          AND NOT EXISTS (SELECT FROM private.submission_receipts r WHERE r.operation='client.invitation'
            AND (r.organization_id,r.user_id,r.submission_id,r.payload_fingerprint)
              =(g.organization_id,g.actor_user_id,g.submission_id,g.payload_fingerprint))) THEN
    RAISE EXCEPTION 'Phase C blocked: unresolved invitation generation' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.staff_invitation_delivery WHERE delivery_status IN ('queued','failed','processing') OR lease_token IS NOT NULL OR lease_until IS NOT NULL
          OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL)))
     OR EXISTS(SELECT FROM public.client_invitation_delivery WHERE delivery_status IN ('queued','failed','processing') OR lease_token IS NOT NULL OR lease_until IS NOT NULL
          OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL))) THEN
    RAISE EXCEPTION 'Phase C blocked: unresolved invitation delivery' USING ERRCODE='23514';
  END IF;
END
$split_gate$;
DO $guard$
BEGIN
  IF (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum
    WHERE enumtypid='public.client_membership_role'::regtype)
    IS DISTINCT FROM ARRAY['client_admin','viewer'] THEN
    RAISE EXCEPTION 'Unexpected client role enum version';
  END IF;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid=to_regprocedure('public.reserve_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role)')) IS DISTINCT FROM '498b1f8834201571b46f2add3b56fae1' THEN RAISE EXCEPTION 'Unexpected reserve_client_invitation_generation version'; END IF;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid=to_regprocedure('public.finalize_client_invitation_generation(uuid,uuid,uuid,text,public.client_membership_role,uuid,boolean,text,text,uuid)')) IS DISTINCT FROM '00d48dcedd427c13575027f1c992152b' THEN RAISE EXCEPTION 'Unexpected finalize_client_invitation_generation version'; END IF;
  IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('public','private') AND p.prokind='f'
      AND p.prosrc ~ $pattern$\mviewer\M$pattern$) <> 2 THEN
    RAISE EXCEPTION 'Unexpected client role literal dependencies';
  END IF;
END
$guard$;

ALTER TYPE public.client_membership_role RENAME VALUE 'viewer' TO 'client_viewer';

create or replace function public.reserve_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,p_role public.client_membership_role)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; fingerprint text; replay jsonb; prior private.client_invitation_generation; token uuid;
begin
  if p_role is distinct from 'client_viewer'::public.client_membership_role then
    raise exception 'Only the Client access role is supported' using errcode='22023';
  end if;
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  if p_email is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or p_role is null then
    raise exception 'Invalid client invitation' using errcode='PT400'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role','viewer'::text));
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
    on conflict(organization_id,actor_user_id,submission_id) do update set
      (lease_token,lease_until)=(excluded.lease_token,excluded.lease_until);
  return jsonb_build_object('state','acquired','lease',token);
end; $$;

create or replace function public.finalize_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,
  p_role public.client_membership_role,p_user uuid,p_account_confirmed boolean,p_token_hash text,p_link_type text,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; generation private.client_invitation_generation; fingerprint text; replay jsonb; invitation_id uuid;
begin
  if p_role is distinct from 'client_viewer'::public.client_membership_role then
    raise exception 'Only the Client access role is supported' using errcode='22023';
  end if;
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role','viewer'::text));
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
