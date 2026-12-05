-- WP-8 client interfaces are security-barrier projections, not table grants.
BEGIN;
ALTER TABLE public.client_job_updates ADD COLUMN eta_confirmed_name text, ADD COLUMN proposed_eta_at timestamptz;
ALTER TABLE public.operations_jobs ADD COLUMN client_link_changed_at timestamptz;
ALTER TABLE public.client_job_updates ALTER COLUMN created_at SET DEFAULT clock_timestamp();
UPDATE public.client_job_updates u SET eta_confirmed_name=trim(m.display_name)
  FROM public.organization_memberships m WHERE m.id=u.eta_confirmed_by AND m.organization_id=u.operator_organization_id
  AND u.confirmed_eta_at IS NOT NULL AND trim(m.display_name)<>''
  AND m.is_active AND m.role IN ('admin','director','ops_controller','staff');

CREATE FUNCTION private.wp8_track_client_relink()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF NEW.client_organization_id IS DISTINCT FROM OLD.client_organization_id THEN NEW.client_link_changed_at:=clock_timestamp(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER wp8_track_client_relink BEFORE UPDATE OF client_organization_id ON public.operations_jobs
 FOR EACH ROW EXECUTE FUNCTION private.wp8_track_client_relink();

CREATE FUNCTION private.wp8_record_eta_confirmation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.organization_memberships;
BEGIN
  IF NEW.confirmed_eta_at IS NULL THEN NEW.eta_confirmed_name:=NULL; RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.confirmed_eta_at IS NOT DISTINCT FROM OLD.confirmed_eta_at
    AND NEW.eta_confirmed_by IS NOT DISTINCT FROM OLD.eta_confirmed_by THEN
    NEW.eta_confirmed_name:=OLD.eta_confirmed_name; RETURN NEW;
  END IF;
  SELECT * INTO m FROM public.organization_memberships WHERE id=NEW.eta_confirmed_by
    AND organization_id=NEW.operator_organization_id AND user_id=(SELECT auth.uid()) AND is_active
    AND role IN('admin','director','ops_controller','staff') AND length(trim(display_name))>0;
  IF NOT FOUND THEN RAISE EXCEPTION 'A named staff confirmer is required' USING ERRCODE='42501'; END IF;
  NEW.eta_confirmed_name:=trim(m.display_name);
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  VALUES(m.organization_id,m.user_id,m.id,'client.eta_confirmed','client_job_update',NEW.id,
    jsonb_build_object('eta',NEW.confirmed_eta_at,'staff_name',NEW.eta_confirmed_name,'job_id',NEW.job_id));
  RETURN NEW;
END $$;
CREATE TRIGGER wp8_record_eta_confirmation BEFORE INSERT OR UPDATE OF confirmed_eta_at,eta_confirmed_by,eta_confirmed_name ON public.client_job_updates
 FOR EACH ROW EXECUTE FUNCTION private.wp8_record_eta_confirmation();
REVOKE ALL ON FUNCTION private.wp8_track_client_relink(),private.wp8_record_eta_confirmation() FROM PUBLIC,anon,authenticated,service_role;

CREATE VIEW public.wp8_client_identity WITH(security_barrier=true) AS
SELECT m.client_organization_id,m.operator_organization_id,m.role::text,c.display_name
FROM public.client_memberships m JOIN public.client_organizations c
 ON c.id=m.client_organization_id AND c.operator_organization_id=m.operator_organization_id
WHERE m.user_id=(SELECT auth.uid()) AND (private.wp8_client_member(m.client_organization_id)).id=m.id;
CREATE VIEW public.wp8_client_shipments WITH(security_barrier=true) AS
SELECT j.id,j.organization_id AS operator_organization_id,j.client_organization_id,j.job_number AS reference,j.customer_reference,
       j.service_type AS service,j.direction,j.status,j.created_at,
       CASE WHEN latest.eta_confirmed_by IS NOT NULL AND nullif(trim(latest.eta_confirmed_name),'') IS NOT NULL THEN latest.confirmed_eta_at END AS confirmed_eta,
       CASE WHEN latest.eta_confirmed_by IS NOT NULL AND latest.confirmed_eta_at IS NOT NULL THEN latest.eta_confirmed_name END AS eta_confirmed_by
FROM public.operations_jobs j
LEFT JOIN LATERAL (
  SELECT u.confirmed_eta_at,u.eta_confirmed_by,u.eta_confirmed_name FROM public.client_job_updates u
  WHERE u.operator_organization_id=j.organization_id AND u.client_organization_id=j.client_organization_id AND u.job_id=j.id
   AND (j.client_link_changed_at IS NULL OR u.created_at>=j.client_link_changed_at)
  ORDER BY u.created_at DESC,u.id DESC LIMIT 1
) latest ON true
WHERE j.status<>'draft' AND private.has_active_client_membership(j.client_organization_id);
CREATE VIEW public.wp8_client_updates WITH(security_barrier=true) AS
SELECT u.id,u.client_organization_id,u.job_id,u.label,u.occurred_at,u.created_at,
  CASE WHEN u.eta_confirmed_by IS NOT NULL AND nullif(trim(u.eta_confirmed_name),'') IS NOT NULL THEN u.confirmed_eta_at END AS confirmed_eta_at,
  CASE WHEN u.eta_confirmed_by IS NOT NULL AND u.confirmed_eta_at IS NOT NULL THEN u.eta_confirmed_name END AS eta_confirmed_by
FROM public.client_job_updates u JOIN public.operations_jobs j
 ON j.id=u.job_id AND j.organization_id=u.operator_organization_id AND j.client_organization_id=u.client_organization_id
WHERE j.status<>'draft' AND (j.client_link_changed_at IS NULL OR u.created_at>=j.client_link_changed_at)
  AND private.has_active_client_membership(j.client_organization_id);
CREATE VIEW public.wp8_client_requests WITH(security_barrier=true) AS
SELECT r.id,r.client_organization_id,r.reference,r.request_type,r.status,r.created_at,r.requested_date,
  CASE WHEN private.has_active_client_membership(j.client_organization_id) AND j.client_organization_id=r.client_organization_id
    AND j.status<>'draft' THEN j.id END AS job_id
FROM public.client_requests r LEFT JOIN public.operations_jobs j ON j.id=coalesce(r.job_id,r.source_job_id) AND j.organization_id=r.operator_organization_id
WHERE private.has_active_client_membership(r.client_organization_id);

CREATE VIEW public.wp8_client_team WITH(security_barrier=true) AS
SELECT m.id,m.client_organization_id,u.email,m.role::text
FROM public.client_memberships m JOIN auth.users u ON u.id=m.user_id
WHERE m.is_active AND m.revoked_at IS NULL AND (private.wp8_client_member(m.client_organization_id)).id IS NOT NULL
  AND (m.user_id=(SELECT auth.uid()) OR (private.wp8_client_member(m.client_organization_id)).role='client_admin');

CREATE VIEW public.wp8_client_team_invites WITH(security_barrier=true) AS
SELECT i.id,i.client_organization_id,i.canonical_email AS email,i.requested_role::text AS role,i.status,
  i.delivery_state,i.expires_at
FROM public.client_invitations i
WHERE (private.wp8_client_member(i.client_organization_id)).role='client_admin'
  AND i.status='pending' AND i.expires_at>now();

CREATE VIEW public.wp8_my_client_invites WITH(security_barrier=true) AS
SELECT i.id,i.client_organization_id,c.display_name,i.requested_role::text AS role,i.expires_at
FROM public.client_invitations i JOIN public.client_organizations c ON c.id=i.client_organization_id AND c.operator_organization_id=i.operator_organization_id
JOIN auth.users u ON u.id=(SELECT auth.uid()) AND lower(trim(u.email))=i.canonical_email
  AND nullif(to_jsonb(u)->>'email_confirmed_at','') IS NOT NULL
WHERE i.status='pending' AND i.expires_at>now() AND c.is_active;
REVOKE ALL ON public.wp8_client_identity,public.wp8_client_shipments,public.wp8_client_updates,public.wp8_client_requests,
  public.wp8_client_team,public.wp8_client_team_invites,public.wp8_my_client_invites FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.wp8_client_identity,public.wp8_client_shipments,public.wp8_client_updates,public.wp8_client_requests,
  public.wp8_client_team,public.wp8_client_team_invites,public.wp8_my_client_invites TO authenticated;

-- Staff still share the authenticated role and use existing RLS on operations
-- tables. These client-specific tables are only permitted through projections.
REVOKE ALL ON public.client_organizations,public.client_memberships,public.client_requests,public.client_job_updates,
  public.client_document_shares,public.client_invitations FROM PUBLIC,anon,authenticated;
COMMIT;
