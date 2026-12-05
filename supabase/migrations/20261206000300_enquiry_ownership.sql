-- WP-6: explicit routing without guessing an operator or assigning old enquiries.
BEGIN;
ALTER TABLE public.enquiries
  ADD COLUMN organization_id uuid REFERENCES public.organizations(id),
  ADD COLUMN owner_membership_id uuid,
  ADD COLUMN backup_membership_id uuid,
  ADD COLUMN stage text NOT NULL DEFAULT 'unassigned',
  ADD COLUMN first_reply_due_at timestamptz,
  ADD COLUMN escalation_level smallint NOT NULL DEFAULT -1,
  ADD COLUMN first_replied_at timestamptz,
  ADD CONSTRAINT enquiries_wp6_owner_fk FOREIGN KEY(organization_id,owner_membership_id)
    REFERENCES public.organization_memberships(organization_id,id),
  ADD CONSTRAINT enquiries_wp6_backup_fk FOREIGN KEY(organization_id,backup_membership_id)
    REFERENCES public.organization_memberships(organization_id,id),
  ADD CONSTRAINT enquiries_wp6_pair_ck CHECK (
    (owner_membership_id IS NULL AND backup_membership_id IS NULL)
    OR (organization_id IS NOT NULL AND owner_membership_id IS NOT NULL
      AND backup_membership_id IS NOT NULL AND owner_membership_id<>backup_membership_id)
  ),
  ADD CONSTRAINT enquiries_wp6_stage_ck CHECK (
    (stage='unassigned' AND owner_membership_id IS NULL AND first_replied_at IS NULL)
    OR (stage='open' AND owner_membership_id IS NOT NULL AND first_replied_at IS NULL)
    OR (stage='replied' AND owner_membership_id IS NOT NULL AND first_replied_at IS NOT NULL)
  ),
  ADD CONSTRAINT enquiries_wp6_level_ck CHECK (escalation_level BETWEEN -1 AND 2);
UPDATE public.enquiries SET first_reply_due_at=created_at WHERE first_reply_due_at IS NULL;
ALTER TABLE public.enquiries ALTER COLUMN first_reply_due_at SET NOT NULL;
CREATE INDEX enquiries_wp6_due_idx ON public.enquiries(organization_id,first_reply_due_at,id) WHERE stage='open';
CREATE INDEX enquiries_wp6_board_idx ON public.enquiries(organization_id,created_at DESC,id);

CREATE TABLE private.wp6_public_routing (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  owner_membership_id uuid,
  backup_membership_id uuid,
  cloudflare_enabled boolean NOT NULL DEFAULT false,
  FOREIGN KEY(organization_id,owner_membership_id) REFERENCES public.organization_memberships(organization_id,id),
  FOREIGN KEY(organization_id,backup_membership_id) REFERENCES public.organization_memberships(organization_id,id),
  CHECK ((owner_membership_id IS NULL AND backup_membership_id IS NULL)
    OR (owner_membership_id IS NOT NULL AND backup_membership_id IS NOT NULL AND owner_membership_id<>backup_membership_id))
);
ALTER TABLE private.wp6_public_routing ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.wp6_public_routing FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.wp6_enquiry_intake_defaults()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cfg private.wp6_public_routing;
BEGIN
  NEW.first_reply_due_at:=coalesce(NEW.first_reply_due_at,NEW.created_at);
  IF NEW.organization_id IS NULL THEN
    SELECT * INTO cfg FROM private.wp6_public_routing WHERE singleton;
    IF FOUND THEN
      NEW.organization_id:=cfg.organization_id;
      IF (SELECT count(*) FROM public.organization_memberships
          WHERE organization_id=cfg.organization_id AND id IN (cfg.owner_membership_id,cfg.backup_membership_id)
            AND is_active AND role IN ('admin','director','ops_controller','staff'))=2 THEN
        NEW.owner_membership_id:=cfg.owner_membership_id;
        NEW.backup_membership_id:=cfg.backup_membership_id;
        NEW.stage:='open';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.wp6_enquiry_intake_defaults() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER wp6_enquiry_intake_defaults BEFORE INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION private.wp6_enquiry_intake_defaults();

-- Explicit operator configuration; never infer the tenant from the first
-- organisation. The historical backfill is an audited opt-in and does not
-- assign any historical enquiry to a person.
CREATE FUNCTION private.configure_wp6_public_routing(p_approving_admin uuid,p_owner uuid,p_backup uuid,
  p_bind_confirmed_historical boolean DEFAULT false,p_enable_cloudflare boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor public.organization_memberships; current_org uuid; attached integer:=0;
BEGIN
  SELECT * INTO actor FROM public.organization_memberships WHERE id=p_approving_admin AND is_active AND role='admin';
  IF NOT FOUND THEN RAISE EXCEPTION 'An active approving operator admin is required' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(2104980311);
  SELECT organization_id INTO current_org FROM private.wp6_public_routing WHERE singleton FOR UPDATE;
  IF FOUND AND current_org<>actor.organization_id THEN RAISE EXCEPTION 'Public routing is already scoped to another operator' USING ERRCODE='42501'; END IF;
  IF (p_owner IS NOT NULL OR p_backup IS NOT NULL) AND
    (SELECT count(*) FROM public.organization_memberships WHERE organization_id=actor.organization_id
      AND id IN (p_owner,p_backup) AND is_active AND role IN ('admin','director','ops_controller','staff'))<>2
    THEN RAISE EXCEPTION 'Choose an active owner and a different backup from this operator' USING ERRCODE='23514'; END IF;
  INSERT INTO private.wp6_public_routing(organization_id,owner_membership_id,backup_membership_id,cloudflare_enabled)
  VALUES(actor.organization_id,p_owner,p_backup,p_enable_cloudflare)
  ON CONFLICT(singleton) DO UPDATE SET owner_membership_id=excluded.owner_membership_id,
    backup_membership_id=excluded.backup_membership_id,cloudflare_enabled=excluded.cloudflare_enabled;
  IF p_bind_confirmed_historical THEN
    UPDATE public.enquiries SET organization_id=actor.organization_id
    WHERE organization_id IS NULL AND stage='unassigned' AND owner_membership_id IS NULL AND backup_membership_id IS NULL;
    GET DIAGNOSTICS attached=ROW_COUNT;
  END IF;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata)
  VALUES(actor.organization_id,actor.user_id,actor.id,'enquiry.routing_configured','organization',actor.organization_id,
    jsonb_build_object('owner',p_owner,'backup',p_backup,'historical_bound',attached,'cloudflare_enabled',p_enable_cloudflare,'executor','database_release_operator'));
  RETURN attached;
END $$;
-- DB owner only. Workspace admins cannot claim unscoped historical rows by
-- calling a public RPC, even if they can administer a different operator.
REVOKE ALL ON FUNCTION private.configure_wp6_public_routing(uuid,uuid,uuid,boolean,boolean) FROM PUBLIC,anon,authenticated,service_role;

ALTER POLICY enquiries_staff_read ON public.enquiries USING (
  organization_id IS NOT NULL AND private.wp4_staff_scope(organization_id)
  AND EXISTS (SELECT FROM public.organization_memberships actor
    WHERE actor.organization_id=enquiries.organization_id AND actor.user_id=(SELECT auth.uid()) AND actor.is_active
    AND (actor.role IN ('admin','director','ops_controller')
      OR (actor.role='staff' AND actor.id IN (enquiries.owner_membership_id,enquiries.backup_membership_id))))
);
COMMIT;
