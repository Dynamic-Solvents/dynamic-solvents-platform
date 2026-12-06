-- PGlite scratch-only continuation of the vetted archived enquiry bridge.
-- This is a historical disposition, not a role map/command or production migration.
DO $archive_retirement_gate$
BEGIN
  IF version() NOT LIKE '%(PGlite 0.5.8) on wasm32-%'
     OR to_regclass('pg_temp.rehearsal_archive_identity') IS NULL
     OR to_regprocedure('private.rehearsal_archived_enquiry_scope_v1(uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'Expected the reviewed isolated archive and its scoped enquiry bridge' USING ERRCODE='55000';
  END IF;
  IF NOT EXISTS(SELECT FROM pg_temp.rehearsal_archive_identity
       WHERE rehearsal_commit='0e56c56be44440620a334ae1daad965c5b500600'
         AND archive_sha256='68f6317a2b31436a35d9654f7ba4e86849aa058575176b20e94eff50b87f4205') THEN
    RAISE EXCEPTION 'Expected the reviewed archive identity' USING ERRCODE='55000';
  END IF;
END
$archive_retirement_gate$;
LOCK TABLE public.organization_memberships,public.staff_invitations,public.audit_events,public.enquiry_history
  IN SHARE ROW EXCLUSIVE MODE;
DO $archive_mapping_gate$
BEGIN
  IF EXISTS(SELECT FROM public.organization_memberships
            WHERE is_active AND role::text NOT IN ('administrator','director','coordinator','driver')) THEN
    RAISE EXCEPTION 'Active archived role requires a separate reviewed disposition' USING ERRCODE='23514';
  END IF;
END
$archive_mapping_gate$;

-- The fixture owner can classify proposal/roster evidence; no caller gets a mapping or activation path.
CREATE FUNCTION private.rehearsal_archived_membership_disposition(old_role text, active boolean)
RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF old_role='driver' THEN RETURN 'old-driver-authority'; END IF;
  IF old_role IN ('administrator','director','coordinator') THEN RETURN 'old-staff-authority'; END IF;
  IF active THEN
    RAISE EXCEPTION 'Active archived role requires a separate reviewed disposition' USING ERRCODE='23514';
  END IF;
  IF old_role='finance_read_only' THEN RETURN 'retired-preserved'; END IF;
  IF old_role='subcontractor' THEN RETURN 'external-history-preserved'; END IF;
  RETURN 'unmapped-history-review';
END;
$$;
REVOKE ALL ON FUNCTION private.rehearsal_archived_membership_disposition(text,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.rehearsal_archived_membership_dispositions (
  organization_id uuid NOT NULL,
  legacy_membership_id uuid NOT NULL,
  legacy_role_label text NOT NULL,
  disposition text NOT NULL CHECK (disposition IN ('retired-preserved','external-history-preserved','unmapped-history-review')),
  PRIMARY KEY (organization_id,legacy_membership_id),
  FOREIGN KEY (organization_id,legacy_membership_id)
    REFERENCES public.organization_memberships(organization_id,id) ON DELETE RESTRICT
);
ALTER TABLE private.rehearsal_archived_membership_dispositions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_archived_membership_dispositions FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO private.rehearsal_archived_membership_dispositions (organization_id,legacy_membership_id,legacy_role_label,disposition)
SELECT m.organization_id,m.id,m.role::text,private.rehearsal_archived_membership_disposition(m.role::text,m.is_active)
FROM public.organization_memberships m
WHERE m.role::text NOT IN ('administrator','director','coordinator','driver');
