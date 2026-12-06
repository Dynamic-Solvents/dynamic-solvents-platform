-- Synthetic Phase D only. Start after the reviewed catalogue check and always roll back.
-- Core roles and issuers are not changed; there is no new invitation route.
LOCK TABLE public.organization_memberships,public.staff_invitations,public.invitation_generation,
  public.staff_invitation_delivery,private.client_invitation_generation,public.client_invitation_delivery
  IN SHARE ROW EXCLUSIVE MODE;
DO $staff_v2_gate$
BEGIN
  IF EXISTS(SELECT FROM public.organization_memberships WHERE is_active
      AND role::text NOT IN ('administrator','director','coordinator','driver')) THEN
    RAISE EXCEPTION 'Staff v2 blocked: unresolved active legacy mapping' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.staff_invitations WHERE status='pending'
    AND (expires_at IS NULL OR expires_at>current_timestamp)) THEN
    RAISE EXCEPTION 'Staff v2 blocked: legacy issuer still owns a pending invitation' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.invitation_generation WHERE status='generating' OR lease_until IS NOT NULL OR lease_token IS NOT NULL)
    OR EXISTS(SELECT FROM private.client_invitation_generation WHERE status='generating' OR lease_until IS NOT NULL OR lease_token IS NOT NULL) THEN
    RAISE EXCEPTION 'Staff v2 blocked: an invitation generator is unresolved' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.staff_invitation_delivery WHERE delivery_status IN ('queued','failed','processing')
        OR lease_until IS NOT NULL OR lease_token IS NOT NULL
        OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL)))
    OR EXISTS(SELECT FROM public.client_invitation_delivery WHERE delivery_status IN ('queued','failed','processing')
        OR lease_until IS NOT NULL OR lease_token IS NOT NULL
        OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL))) THEN
    RAISE EXCEPTION 'Staff v2 blocked: an invitation sender is unresolved' USING ERRCODE='23514';
  END IF;
END
$staff_v2_gate$;

CREATE TYPE private.rehearsal_staff_v2_role AS ENUM ('admin','director','staff');
CREATE TABLE private.rehearsal_staff_v2_member (
  organization_id uuid NOT NULL,id uuid NOT NULL,user_id uuid NOT NULL,
  source_role text NOT NULL CHECK (source_role IN ('administrator','director','coordinator')),
  role private.rehearsal_staff_v2_role NOT NULL,
  source_updated_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  provenance text CHECK (provenance IN ('privileged','assigned_or_cover')),
  version integer NOT NULL DEFAULT 1 CHECK (version>0),
  PRIMARY KEY (organization_id,id),
  UNIQUE (organization_id,user_id)
);
CREATE TABLE private.rehearsal_staff_v2_receipt (
  organization_id uuid NOT NULL,request_id uuid NOT NULL,
  actor_id uuid NOT NULL,member_id uuid NOT NULL,expected_version integer NOT NULL,
  action text NOT NULL,new_role private.rehearsal_staff_v2_role,
  new_version integer NOT NULL,
  PRIMARY KEY(organization_id,request_id)
);
ALTER TABLE private.rehearsal_staff_v2_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_staff_v2_receipt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_staff_v2_member,private.rehearsal_staff_v2_receipt FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO private.rehearsal_staff_v2_member (organization_id,id,user_id,source_role,role,source_updated_at,provenance)
SELECT m.organization_id,m.id,m.user_id,m.role::text,
  CASE m.role::text WHEN 'administrator' THEN 'admin' WHEN 'director' THEN 'director' WHEN 'coordinator' THEN 'staff' END::private.rehearsal_staff_v2_role,m.updated_at,
  CASE m.role::text WHEN 'coordinator' THEN 'assigned_or_cover' ELSE 'privileged' END
FROM public.organization_memberships m
WHERE m.is_active AND m.role::text IN ('administrator','director','coordinator');

-- This permission check applies only to the parallel model. The live legacy RLS stays authoritative.
CREATE FUNCTION private.rehearsal_staff_v2_can_read_enquiry(row_org uuid,assigned_member uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT row_org IS NOT NULL AND EXISTS (
    SELECT FROM private.rehearsal_staff_v2_member v
    JOIN public.organization_memberships legacy
      ON (legacy.organization_id,legacy.id,legacy.user_id)=(v.organization_id,v.id,v.user_id)
      AND legacy.is_active AND legacy.role::text=v.source_role AND legacy.updated_at=v.source_updated_at
    WHERE v.organization_id=row_org AND v.user_id=(SELECT auth.uid()) AND v.is_active
      AND ((v.provenance='privileged' AND v.role IN ('admin','director') AND (SELECT auth.jwt()->>'aal')='aal2')
        OR (v.provenance='assigned_or_cover' AND v.role='staff' AND (v.id=assigned_member OR EXISTS (
          SELECT FROM public.enquiry_triage_config c WHERE c.organization_id=v.organization_id
            AND c.cover_membership_id=v.id AND current_timestamp>=c.cover_from AND current_timestamp<c.cover_until
        ))))
  );
$$;
REVOKE ALL ON FUNCTION private.rehearsal_staff_v2_can_read_enquiry(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.rehearsal_staff_v2_can_read_enquiry(uuid,uuid) TO authenticated;

-- Private rehearsal command: actor is bound to auth.uid and an unmodified approved legacy anchor.
-- No issuer/role grant is deployed. Even v2 promotion cannot widen the legacy actor's authority.
CREATE FUNCTION private.rehearsal_staff_v2_change(
  org uuid,member uuid,expected integer,requested_action text,requested_role private.rehearsal_staff_v2_role,req uuid
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  a private.rehearsal_staff_v2_member;
  prior private.rehearsal_staff_v2_member;
  post private.rehearsal_staff_v2_member;
  replay private.rehearsal_staff_v2_receipt;
BEGIN
  IF req IS NULL OR expected IS NULL OR expected<1 OR requested_action IS NULL OR requested_action NOT IN ('role','revoke')
     OR ((requested_action='role')<>(requested_role IS NOT NULL)) THEN
    RAISE EXCEPTION 'Invalid staff v2 action' USING ERRCODE='22023';
  END IF;
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
    RAISE EXCEPTION 'Current MFA is required' USING ERRCODE='42501';
  END IF;
  PERFORM 1 FROM public.organizations o WHERE o.id=org FOR UPDATE;
  SELECT v.* INTO a FROM private.rehearsal_staff_v2_member v JOIN public.organization_memberships source
    ON (source.organization_id,source.id,source.user_id)=(v.organization_id,v.id,v.user_id)
      AND source.is_active AND source.role::text=v.source_role AND source.updated_at=v.source_updated_at
    WHERE v.organization_id=org AND v.user_id=(SELECT auth.uid()) AND v.is_active
      AND v.provenance='privileged' AND (v.role,v.source_role) IN (('admin','administrator'),('director','director'));
  IF NOT FOUND THEN RAISE EXCEPTION 'Staff v2 manager required' USING ERRCODE='42501'; END IF;
  SELECT * INTO replay FROM private.rehearsal_staff_v2_receipt r WHERE (r.organization_id,r.request_id)=(org,req);
  IF FOUND THEN
    IF (replay.actor_id,replay.member_id,replay.expected_version,replay.action,replay.new_role)
      IS DISTINCT FROM (a.id,member,expected,requested_action,requested_role) THEN
      RAISE EXCEPTION 'Staff v2 request was already recorded for different inputs' USING ERRCODE='23505';
    END IF;
    RETURN replay.new_version;
  END IF;
  IF EXISTS(SELECT FROM public.audit_events event WHERE event.organization_id=org AND event.request_id=req) THEN
    RAISE EXCEPTION 'Request already belongs to another command' USING ERRCODE='23505';
  END IF;
  SELECT v.* INTO prior FROM private.rehearsal_staff_v2_member v JOIN public.organization_memberships source
    ON (source.organization_id,source.id,source.user_id)=(v.organization_id,v.id,v.user_id)
      AND source.is_active AND source.role::text=v.source_role AND source.updated_at=v.source_updated_at
    WHERE v.organization_id=org AND v.id=member FOR UPDATE OF v;
  IF NOT FOUND THEN RAISE EXCEPTION 'Staff v2 membership unavailable' USING ERRCODE='42501'; END IF;
  IF (requested_role='admin' OR prior.role='admin') AND a.role<>'admin' THEN
    RAISE EXCEPTION 'Only admin may manage this role' USING ERRCODE='42501';
  END IF;
  IF prior.version<>expected OR NOT prior.is_active OR (requested_action='role' AND prior.role=requested_role) THEN
    RAISE EXCEPTION 'Staff v2 state changed or action was already applied' USING ERRCODE='40001';
  END IF;
  IF prior.role='admin' AND NOT EXISTS (
    SELECT FROM private.rehearsal_staff_v2_member v JOIN public.organization_memberships source
      ON (source.organization_id,source.id,source.user_id)=(v.organization_id,v.id,v.user_id)
      AND source.is_active AND source.role::text=v.source_role AND source.updated_at=v.source_updated_at
    WHERE v.organization_id=org AND v.id<>prior.id AND v.is_active
      AND v.role='admin' AND v.source_role='administrator' AND v.provenance='privileged'
  ) THEN RAISE EXCEPTION 'The last administrator cannot be removed' USING ERRCODE='23514'; END IF;
  UPDATE private.rehearsal_staff_v2_member v
    SET role=coalesce(requested_role,v.role),is_active=(requested_action<>'revoke'),provenance=null,version=v.version+1
    WHERE (v.organization_id,v.id)=(org,member) RETURNING * INTO post;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,before_state,after_state)
    VALUES(org,a.user_id,a.id,'rehearsal.staff_v2.changed','organization_membership',member,req,
      jsonb_build_object('role',prior.role,'active',prior.is_active,'version',prior.version),
      jsonb_build_object('role',post.role,'active',post.is_active,'version',post.version,'legacyAuthorityRetained',true));
  INSERT INTO private.rehearsal_staff_v2_receipt
    VALUES(org,req,a.id,member,expected,requested_action,requested_role,post.version);
  RETURN post.version;
END;
$$;
REVOKE ALL ON FUNCTION private.rehearsal_staff_v2_change(uuid,uuid,integer,text,private.rehearsal_staff_v2_role,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.rehearsal_staff_v2_change(uuid,uuid,integer,text,private.rehearsal_staff_v2_role,uuid) TO authenticated;
