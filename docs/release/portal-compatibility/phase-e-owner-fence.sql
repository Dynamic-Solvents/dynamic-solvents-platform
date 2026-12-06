-- Phase E, synthetic rollback-only. Prepare Phase D and run exact reviewed catalogue checks first.
-- The durable architecture interlock is not a live migration. An old staff issuer remains paused.
DO $fence_preflight$
BEGIN
 IF to_regclass('private.rehearsal_staff_v2_member') IS NULL
    OR EXISTS(SELECT FROM public.staff_invitations WHERE status='pending' AND (expires_at IS NULL OR expires_at>current_timestamp))
    OR EXISTS(SELECT FROM public.invitation_generation WHERE status='generating' OR lease_token IS NOT NULL OR lease_until IS NOT NULL)
    OR EXISTS(SELECT FROM public.staff_invitation_delivery WHERE delivery_status IN ('queued','failed','processing') OR lease_token IS NOT NULL OR lease_until IS NOT NULL) THEN
   RAISE EXCEPTION 'Staff authority switch is not prepared or drained' USING ERRCODE='23514';
 END IF;
END
$fence_preflight$;

-- Change only the shared front-door role predicate; driver behavior and signature stay identical.
create or replace function public.reserve_invitation_generation(p_actor uuid,p_email text,p_role public.portal_role,
  p_name text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org_id uuid; current_row public.invitation_generation; prior_delivery public.staff_invitation_delivery; new_token uuid;
begin
  IF p_role IS DISTINCT FROM 'driver'::public.portal_role THEN
    RAISE EXCEPTION 'Legacy staff reservation is fenced' USING ERRCODE='42501';
  END IF;
  if p_role is null or p_role::text not in ('administrator','director','coordinator','driver') or p_request_id is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or
     (p_role::text in ('driver') and length(trim(coalesce(p_name,''))) not between 2 and 160) or
     (p_role::text not in ('driver') and p_name is not null) then
    raise exception 'Invalid invitation reservation' using errcode='22023'; end if;
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text = 'administrator';
  if org_id is null then raise exception 'Invitation access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=org_id for update;
  select * into prior_delivery from public.staff_invitation_delivery where request_id=p_request_id;
  if found then
    if prior_delivery.organization_id<>org_id or prior_delivery.canonical_email<>p_email or
       prior_delivery.requested_role<>p_role or prior_delivery.requested_name is distinct from p_name then
      raise exception 'Request ID conflict' using errcode='23505'; end if;
    if prior_delivery.delivery_status in ('superseded','expired','dead_letter') then
      return jsonb_build_object('state','superseded'); end if;
    return jsonb_build_object('state','queued');
  end if;
  select * into current_row from public.invitation_generation
    where organization_id=org_id and canonical_email=p_email for update;
  if found then
    if current_row.request_id=p_request_id then
      if current_row.requested_role<>p_role or current_row.requested_name is distinct from p_name then
        raise exception 'Request ID conflict' using errcode='23505'; end if;
      if current_row.status='queued' then return jsonb_build_object('state','queued'); end if;
      if current_row.lease_until>now() then return jsonb_build_object('state','busy'); end if;
    elsif current_row.status='generating' and current_row.lease_until>now() then
      return jsonb_build_object('state','busy');
    end if;
  end if;
  new_token:=gen_random_uuid();
  insert into public.invitation_generation(organization_id,canonical_email,request_id,requested_role,requested_name,status,lease_token,lease_until)
  values(org_id,p_email,p_request_id,p_role,p_name,'generating',new_token,now()+interval '2 minutes')
  on conflict(organization_id,canonical_email) do update set request_id=excluded.request_id,
    requested_role=excluded.requested_role,requested_name=excluded.requested_name,status='generating',
    lease_token=excluded.lease_token,lease_until=excluded.lease_until,updated_at=now();
  update public.staff_invitation_delivery set delivery_status='superseded',token_hash=null,
    lease_token=null,lease_until=null where organization_id=org_id and canonical_email=p_email
    and delivery_status in ('queued','failed','processing');
  return jsonb_build_object('state','acquired','lease',new_token);
end $$;

-- Fence the actual mutation bodies, not just EXECUTE ACLs: the old shared management
-- dispatcher can reach manage_staff_membership under a definer identity.
CREATE OR REPLACE FUNCTION public.manage_staff_membership(
  p_actor uuid,p_target uuid,p_action text,p_role public.portal_role,p_request_id uuid
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Legacy staff write is fenced' USING ERRCODE='42501'; END;
$$;
CREATE OR REPLACE FUNCTION public.grant_staff_membership(
  p_actor uuid,p_user uuid,p_email text,p_role public.portal_role,p_account_confirmed boolean,p_request_id uuid
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Legacy staff write is fenced' USING ERRCODE='42501'; END;
$$;
CREATE OR REPLACE FUNCTION public.grant_and_queue_staff_invitation(
  p_actor uuid,p_user uuid,p_email text,p_role public.portal_role,p_account_confirmed boolean,p_request_id uuid,
  p_token_hash text,p_link_type text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Legacy staff write is fenced' USING ERRCODE='42501'; END;
$$;
CREATE OR REPLACE FUNCTION public.finalize_staff_invitation_generation(
  p_actor uuid,p_user uuid,p_email text,p_role public.portal_role,p_account_confirmed boolean,p_request_id uuid,
  p_token_hash text,p_link_type text,p_lease uuid
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Legacy staff write is fenced' USING ERRCODE='42501'; END;
$$;

-- Archived setup calls external, staff, then client acceptance. After the staff drain, a zero
-- result means "no legacy staff acceptance"; it is not a fabricated success or canonical grant.
CREATE OR REPLACE FUNCTION public.accept_staff_invitation(p_user uuid,p_email text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM public.staff_invitations WHERE invited_user_id=p_user AND canonical_email=lower(trim(p_email))
   AND status='pending' AND requested_role::text IN ('administrator','director','coordinator')
   AND (expires_at IS NULL OR expires_at>current_timestamp)) THEN
   RAISE EXCEPTION 'Unexpected pending legacy staff invitation after drain' USING ERRCODE='23514';
 END IF;
 RETURN 0;
END;
$$;

-- Archive server direct profile edit keeps only the original display_name column.
-- External functions still mutate their own scoped table state via their unchanged owner path.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.organization_memberships,public.staff_invitations,
 public.invitation_generation,public.staff_invitation_delivery FROM service_role;
GRANT UPDATE (display_name) ON public.organization_memberships TO service_role;

CREATE TABLE private.rehearsal_staff_v2_owner_epoch (
 singleton boolean PRIMARY KEY CHECK (singleton), active_owner text NOT NULL CHECK (active_owner='staff_v2'),
 epoch integer UNIQUE NOT NULL CHECK (epoch=2), new_staff_issuance_paused boolean NOT NULL CHECK (new_staff_issuance_paused)
);
REVOKE ALL ON private.rehearsal_staff_v2_owner_epoch FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO private.rehearsal_staff_v2_owner_epoch VALUES (true,'staff_v2',2,true);
GRANT EXECUTE ON FUNCTION private.rehearsal_staff_v2_change(uuid,uuid,integer,text,private.rehearsal_staff_v2_role,uuid) TO authenticated;
