-- Phase G, disposable synthetic PGlite only. Requires prepared D/E/F; always roll back.
-- Approvals and verified identity receipts here are fixture records, not a platform Auth flow.
ALTER TABLE private.rehearsal_staff_v2_member
  ADD COLUMN origin text NOT NULL DEFAULT 'legacy',
  ALTER COLUMN source_role DROP NOT NULL, ALTER COLUMN source_epoch DROP NOT NULL, ALTER COLUMN source_revision DROP NOT NULL,
  ADD CONSTRAINT rehearsal_staff_origin_check CHECK (
    (origin='legacy' AND source_role IS NOT NULL AND source_epoch IS NOT NULL AND source_revision IS NOT NULL)
    OR (origin='canonical' AND source_role IS NULL AND source_epoch IS NULL AND source_revision IS NULL AND provenance IS NULL)
  );
CREATE UNIQUE INDEX rehearsal_staff_single_canonical_identity ON private.rehearsal_staff_v2_member(user_id) WHERE origin='canonical';

CREATE TABLE private.rehearsal_staff_provision_approval (
  organization_id uuid NOT NULL, id uuid NOT NULL, subject_id uuid NOT NULL,
  role private.rehearsal_staff_v2_role NOT NULL, approved_by uuid NOT NULL,
  expires_at timestamptz NOT NULL, cancelled_at timestamptz, consumed_request uuid,
  PRIMARY KEY (organization_id,id),
  UNIQUE (organization_id,id,subject_id)
);
CREATE TABLE private.rehearsal_staff_verified_readiness (
  organization_id uuid NOT NULL, approval_id uuid NOT NULL, subject_id uuid NOT NULL,
  provider_event_id uuid NOT NULL UNIQUE, verified_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id,approval_id),
  FOREIGN KEY (organization_id,approval_id,subject_id)
    REFERENCES private.rehearsal_staff_provision_approval(organization_id,id,subject_id)
);
CREATE TABLE private.rehearsal_staff_provision_receipt (
  organization_id uuid NOT NULL, request_id uuid NOT NULL, actor_id uuid NOT NULL,
  action text NOT NULL CHECK(action IN ('grant','revoke')), input_id uuid NOT NULL, expected_version integer NOT NULL,
  member_id uuid NOT NULL, committed_version integer NOT NULL,
  PRIMARY KEY (organization_id,request_id)
);
ALTER TABLE private.rehearsal_staff_provision_approval ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_staff_verified_readiness ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_staff_provision_receipt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_staff_provision_approval,private.rehearsal_staff_verified_readiness,private.rehearsal_staff_provision_receipt
  FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.rehearsal_staff_provision(
 org uuid, operation text, input_id uuid, expected integer, req uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  a private.rehearsal_staff_v2_member;
  approv private.rehearsal_staff_provision_approval;
  prior private.rehearsal_staff_v2_member;
  result private.rehearsal_staff_v2_member;
  replay private.rehearsal_staff_provision_receipt;
BEGIN
  IF org IS NULL OR req IS NULL OR input_id IS NULL OR expected IS NULL OR operation IS NULL
     OR operation NOT IN ('grant','revoke') OR (operation='grant' AND expected<>0)
     OR (operation='revoke' AND expected<1) THEN
     RAISE EXCEPTION 'Invalid staff provisioning request' USING ERRCODE='22023';
  END IF;
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
     RAISE EXCEPTION 'Current MFA is required for staff provisioning' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS(SELECT FROM private.rehearsal_staff_v2_owner_epoch e WHERE e.active_owner='staff_v2' AND e.epoch=2) THEN
     RAISE EXCEPTION 'Staff provisioning has no fenced owner' USING ERRCODE='55000';
  END IF;
  PERFORM 1 FROM public.organizations o WHERE o.id=org FOR UPDATE;
  SELECT v.* INTO a FROM private.rehearsal_staff_v2_member v JOIN public.organization_memberships m
    ON (m.organization_id,m.id,m.user_id)=(v.organization_id,v.id,v.user_id) AND m.is_active AND m.role::text='administrator'
  WHERE v.organization_id=org AND v.user_id=(SELECT auth.uid()) AND v.is_active
    AND v.origin='legacy' AND v.role='admin' AND v.provenance='privileged' AND v.source_role='administrator'
    AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision);
  IF NOT FOUND THEN RAISE EXCEPTION 'Current administrator required for staff provisioning' USING ERRCODE='42501'; END IF;
  SELECT * INTO replay FROM private.rehearsal_staff_provision_receipt r WHERE (r.organization_id,r.request_id)=(org,req);
  IF FOUND THEN
     IF (replay.actor_id,replay.action,replay.input_id,replay.expected_version) IS DISTINCT FROM (a.id,operation,input_id,expected) THEN
        RAISE EXCEPTION 'Provisioning request conflicts with its receipt' USING ERRCODE='23505';
     END IF;
     SELECT v.* INTO result FROM private.rehearsal_staff_v2_member v
        WHERE (v.organization_id,v.id)=(org,replay.member_id) AND v.origin='canonical';
     IF NOT FOUND THEN RAISE EXCEPTION 'Provisioning receipt requires reconciliation' USING ERRCODE='55000'; END IF;
     RETURN jsonb_build_object('memberId',result.id,'operation',operation,'recordedVersion',replay.committed_version,
       'currentlyActive',result.is_active,'replayed',true);
  END IF;
  IF EXISTS(SELECT FROM public.audit_events e WHERE (e.organization_id,e.request_id)=(org,req)) THEN
     RAISE EXCEPTION 'Provisioning request already belongs to another action' USING ERRCODE='23505';
  END IF;

  IF operation='grant' THEN
    SELECT x.* INTO approv FROM private.rehearsal_staff_provision_approval x
      WHERE (x.organization_id,x.id)=(org,input_id) FOR UPDATE;
    IF NOT FOUND OR approv.cancelled_at IS NOT NULL OR approv.expires_at<=current_timestamp THEN
      RAISE EXCEPTION 'Staff approval is missing, expired or cancelled' USING ERRCODE='42501';
    END IF;
    IF approv.consumed_request IS NOT NULL THEN RAISE EXCEPTION 'Staff approval already consumed' USING ERRCODE='23505'; END IF;
    IF NOT EXISTS(SELECT FROM private.rehearsal_staff_v2_member v JOIN public.organization_memberships m
        ON (m.organization_id,m.id,m.user_id)=(v.organization_id,v.id,v.user_id) AND m.is_active AND m.role::text='administrator'
       WHERE (v.organization_id,v.id)=(org,approv.approved_by) AND v.origin='legacy' AND v.is_active AND v.role='admin'
         AND v.provenance='privileged' AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision)) THEN
      RAISE EXCEPTION 'Staff approval no longer has a current administrator' USING ERRCODE='42501';
    END IF;
    IF NOT EXISTS(SELECT FROM private.rehearsal_staff_verified_readiness r JOIN auth.users u ON u.id=r.subject_id
      WHERE (r.organization_id,r.approval_id,r.subject_id)=(org,approv.id,approv.subject_id)
       AND r.verified_at<=current_timestamp AND r.expires_at>current_timestamp AND u.email_confirmed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Verified onboarding readiness required' USING ERRCODE='42501';
    END IF;
    IF EXISTS(SELECT FROM public.organization_memberships m WHERE m.user_id=approv.subject_id)
       OR EXISTS(SELECT FROM public.client_memberships m WHERE m.user_id=approv.subject_id)
       OR EXISTS(SELECT FROM public.staff_invitations i WHERE i.invited_user_id=approv.subject_id
          AND i.status='pending' AND (i.expires_at IS NULL OR i.expires_at>current_timestamp))
       OR EXISTS(SELECT FROM private.rehearsal_staff_v2_member v WHERE v.user_id=approv.subject_id) THEN
      RAISE EXCEPTION 'Subject belongs to an existing or unresolved authority lane' USING ERRCODE='23505';
    END IF;
    INSERT INTO private.rehearsal_staff_v2_member(organization_id,id,user_id,role,origin)
      VALUES(org,gen_random_uuid(),approv.subject_id,approv.role,'canonical') RETURNING * INTO result;
    UPDATE private.rehearsal_staff_provision_approval x SET consumed_request=req WHERE (x.organization_id,x.id)=(org,approv.id);
  ELSE
    SELECT v.* INTO prior FROM private.rehearsal_staff_v2_member v
      WHERE (v.organization_id,v.id)=(org,input_id) AND v.origin='canonical' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Canonical staff membership unavailable' USING ERRCODE='42501'; END IF;
    IF NOT prior.is_active OR prior.version<>expected THEN RAISE EXCEPTION 'Canonical staff state changed' USING ERRCODE='40001'; END IF;
    UPDATE private.rehearsal_staff_v2_member v SET is_active=false,version=v.version+1
      WHERE (v.organization_id,v.id)=(org,prior.id) RETURNING * INTO result;
  END IF;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,
    request_id,before_state,after_state)
    VALUES(org,a.user_id,a.id,'rehearsal.staff_provision.'||operation,'organization_membership',result.id,req,
      CASE WHEN operation='revoke' THEN jsonb_build_object('role',prior.role,'active',prior.is_active,'version',prior.version) END,
      jsonb_build_object('role',result.role,'active',result.is_active,'version',result.version));
  INSERT INTO private.rehearsal_staff_provision_receipt
    VALUES(org,req,a.id,operation,input_id,expected,result.id,result.version);
  RETURN jsonb_build_object('memberId',result.id,'operation',operation,'recordedVersion',result.version,
    'currentlyActive',result.is_active,'replayed',false);
END;
$$;
REVOKE ALL ON FUNCTION private.rehearsal_staff_provision(uuid,text,uuid,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.rehearsal_staff_provision(uuid,text,uuid,integer,uuid) TO authenticated;
