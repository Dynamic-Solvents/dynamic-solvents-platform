-- Phase F synthetic experiment, sourced from reviewed Phase D only. Always roll back.
-- No schema change to the actual membership table's fields and no new issuer.
LOCK TABLE public.organization_memberships IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE private.rehearsal_staff_source_epoch (
  singleton boolean PRIMARY KEY CHECK (singleton), epoch uuid NOT NULL UNIQUE
);
INSERT INTO private.rehearsal_staff_source_epoch VALUES (true,gen_random_uuid());
CREATE SEQUENCE private.rehearsal_staff_source_seq AS bigint START 1 NO CYCLE;
CREATE TABLE private.rehearsal_staff_source_revision (
  membership_id uuid PRIMARY KEY, revision bigint NOT NULL, present boolean NOT NULL
);
ALTER TABLE private.rehearsal_staff_source_epoch ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_staff_source_revision ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_staff_source_epoch,private.rehearsal_staff_source_revision FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON SEQUENCE private.rehearsal_staff_source_seq FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO private.rehearsal_staff_source_revision(membership_id,revision,present)
SELECT id,nextval('private.rehearsal_staff_source_seq'),true FROM public.organization_memberships ORDER BY id;

-- Keep absence as a tombstone. Recreating the same membership key issues a new revision.
CREATE FUNCTION private.rehearsal_staff_note_authz_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF TG_OP='UPDATE' AND ROW(OLD.id,OLD.organization_id,OLD.user_id,OLD.role,OLD.is_active)
     IS NOT DISTINCT FROM ROW(NEW.id,NEW.organization_id,NEW.user_id,NEW.role,NEW.is_active) THEN RETURN NEW;
  END IF;
  IF TG_OP='DELETE' OR (TG_OP='UPDATE' AND OLD.id IS DISTINCT FROM NEW.id) THEN
    INSERT INTO private.rehearsal_staff_source_revision VALUES (OLD.id,nextval('private.rehearsal_staff_source_seq'),false)
      ON CONFLICT(membership_id) DO UPDATE SET revision=EXCLUDED.revision,present=false;
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  END IF;
  INSERT INTO private.rehearsal_staff_source_revision VALUES (NEW.id,nextval('private.rehearsal_staff_source_seq'),true)
    ON CONFLICT(membership_id) DO UPDATE SET revision=EXCLUDED.revision,present=true;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rehearsal_staff_note_authz_change() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER rehearsal_staff_authz_legacy_lifecycle
AFTER INSERT OR DELETE OR UPDATE ON public.organization_memberships
FOR EACH ROW EXECUTE FUNCTION private.rehearsal_staff_note_authz_change();

ALTER TABLE private.rehearsal_staff_v2_member
 ADD COLUMN source_epoch uuid, ADD COLUMN source_revision bigint;
UPDATE private.rehearsal_staff_v2_member v
 SET source_epoch=e.epoch,source_revision=r.revision
 FROM private.rehearsal_staff_source_revision r CROSS JOIN private.rehearsal_staff_source_epoch e
 WHERE v.id=r.membership_id AND r.present AND e.singleton;
ALTER TABLE private.rehearsal_staff_v2_member
 ALTER COLUMN source_epoch SET NOT NULL, ALTER COLUMN source_revision SET NOT NULL,
 DROP COLUMN source_updated_at;

CREATE FUNCTION private.rehearsal_staff_source_is_current(member_id uuid, epoch_id uuid, revision_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT exists(SELECT FROM private.rehearsal_staff_source_epoch e
   CROSS JOIN private.rehearsal_staff_source_revision r
   WHERE e.singleton AND e.epoch=epoch_id AND r.membership_id=member_id AND r.revision=revision_id AND r.present);
$$;
REVOKE ALL ON FUNCTION private.rehearsal_staff_source_is_current(uuid,uuid,bigint) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.rehearsal_staff_v2_can_read_enquiry(row_org uuid,assigned_member uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT row_org IS NOT NULL AND EXISTS (
    SELECT FROM private.rehearsal_staff_v2_member v
    JOIN public.organization_memberships legacy
      ON (legacy.organization_id,legacy.id,legacy.user_id)=(v.organization_id,v.id,v.user_id)
      AND legacy.is_active AND legacy.role::text=v.source_role AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision)
    WHERE v.organization_id=row_org AND v.user_id=(SELECT auth.uid()) AND v.is_active
      AND ((v.provenance='privileged' AND v.role IN ('admin','director') AND (SELECT auth.jwt()->>'aal')='aal2')
        OR (v.provenance='assigned_or_cover' AND v.role='staff' AND (v.id=assigned_member OR EXISTS (
          SELECT FROM public.enquiry_triage_config c WHERE c.organization_id=v.organization_id
            AND c.cover_membership_id=v.id AND current_timestamp>=c.cover_from AND current_timestamp<c.cover_until
        ))))
  );
$$;

CREATE OR REPLACE FUNCTION private.rehearsal_staff_v2_change(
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
      AND source.is_active AND source.role::text=v.source_role AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision)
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
      AND source.is_active AND source.role::text=v.source_role AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision)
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
      AND source.is_active AND source.role::text=v.source_role AND private.rehearsal_staff_source_is_current(v.id,v.source_epoch,v.source_revision)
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
