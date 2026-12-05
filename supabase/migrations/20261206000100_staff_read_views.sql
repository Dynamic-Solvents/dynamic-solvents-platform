-- WP-4: narrow staff-only read models. No unrestricted definer view or write grant.
BEGIN;
CREATE FUNCTION private.wp4_staff_scope(p_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT FROM public.organization_memberships m
    WHERE m.organization_id=p_org AND m.user_id=(SELECT auth.uid()) AND m.is_active
      AND (m.role IN ('staff','ops_controller')
        OR (m.role IN ('admin','director') AND coalesce((SELECT auth.jwt())->>'aal','')='aal2'))
  );
$$;

-- Link rows are intentionally not granted directly to authenticated.
-- Reveal only an unambiguous, same-tenant job already readable by staff.
CREATE FUNCTION private.wp4_intake_job(p_org uuid,p_document uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN count(*)=1 THEN (array_agg(l.job_id))[1] END
  FROM public.operations_job_documents l
  JOIN public.source_documents d ON d.organization_id=l.organization_id AND d.id=l.document_id
  WHERE l.organization_id=p_org AND l.document_id=p_document
    AND private.wp4_staff_scope(p_org)
    AND private.has_org_role(p_org,ARRAY['admin','director','ops_controller','staff']::public.portal_role[]);
$$;
REVOKE ALL ON FUNCTION private.wp4_staff_scope(uuid),private.wp4_intake_job(uuid,uuid)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp4_staff_scope(uuid),private.wp4_intake_job(uuid,uuid) TO authenticated;

CREATE VIEW public.wp4_staff_jobs WITH (security_invoker=true,security_barrier=true) AS
SELECT j.organization_id,j.id,j.job_number,j.direction::text,j.status::text,j.updated_at,j.version,
       owner.id AS owner_id,owner.display_name AS owner, backup.id AS backup_id,backup.display_name AS backup,
       (SELECT count(*)::integer FROM public.operations_movements m
        WHERE m.organization_id=j.organization_id AND m.job_id=j.id) AS movement_count,
       (SELECT max(a.escalation_level)::integer FROM public.alerts a
        WHERE a.organization_id=j.organization_id AND a.job_id=j.id
          AND a.status='open' AND a.acknowledged_at IS NULL) AS escalation_level
FROM public.operations_jobs j
LEFT JOIN public.organization_memberships owner ON owner.organization_id=j.organization_id AND owner.id=j.primary_owner_membership_id
  AND owner.is_active AND owner.role IN ('admin','director','ops_controller','staff')
LEFT JOIN public.organization_memberships backup ON backup.organization_id=j.organization_id AND backup.id=j.backup_owner_membership_id
  AND backup.is_active AND backup.role IN ('admin','director','ops_controller','staff')
WHERE private.wp4_staff_scope(j.organization_id);

CREATE VIEW public.wp4_staff_clocks WITH (security_invoker=true,security_barrier=true) AS
SELECT d.organization_id,d.id,d.job_id,j.job_number,d.kind::text,
       CASE WHEN d.verified_at IS NOT NULL AND d.verified_by_membership_id IS NOT NULL
         AND evidence.status='verified' AND evidence.scan_status='clean' THEN d.expires_at END AS due_at,
       j.owner_id,j.owner,j.backup_id,j.backup,j.escalation_level
FROM public.deadline_clocks d JOIN public.wp4_staff_jobs j ON j.organization_id=d.organization_id AND j.id=d.job_id
LEFT JOIN public.source_documents evidence ON evidence.organization_id=d.organization_id AND evidence.id=d.source_document_id
WHERE d.superseded_by_id IS NULL AND j.status NOT IN ('closed','cancelled');

CREATE VIEW public.wp4_staff_alerts WITH (security_invoker=true,security_barrier=true) AS
SELECT a.organization_id,a.id,a.job_id,j.job_number,a.severity::text,
       a.acknowledgement_due_at AS due_at,a.escalation_level::integer,
       j.owner_id,j.owner,j.backup_id,j.backup
FROM public.alerts a JOIN public.wp4_staff_jobs j ON j.organization_id=a.organization_id AND j.id=a.job_id
WHERE a.status='open' AND a.acknowledged_at IS NULL;

CREATE VIEW public.wp4_staff_intake WITH (security_invoker=true,security_barrier=true) AS
SELECT d.organization_id,d.id,j.id AS job_id,j.job_number,d.source::text,d.status::text,d.scan_status::text,d.created_at,
       j.owner_id,j.owner,j.backup_id,j.backup
FROM public.source_documents d
LEFT JOIN public.wp4_staff_jobs j ON j.organization_id=d.organization_id AND j.id=private.wp4_intake_job(d.organization_id,d.id)
WHERE private.wp4_staff_scope(d.organization_id)
AND (d.status <> 'verified' OR d.scan_status <> 'clean');

REVOKE ALL ON public.wp4_staff_jobs,public.wp4_staff_clocks,public.wp4_staff_alerts,public.wp4_staff_intake
  FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.wp4_staff_jobs,public.wp4_staff_clocks,public.wp4_staff_alerts,public.wp4_staff_intake TO authenticated;
COMMIT;
