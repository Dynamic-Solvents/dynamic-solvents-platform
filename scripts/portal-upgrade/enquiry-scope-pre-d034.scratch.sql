-- Scratch-only, transaction-owned by enquiry-scope-pre-d034.test.mjs.
-- This is not a Supabase migration and must not be used to repair a migration ledger.
DO $archived_enquiry_gate$
BEGIN
  IF version() NOT LIKE '%(PGlite 0.5.8) on wasm32-%'
     OR to_regclass('pg_temp.rehearsal_archive_identity') IS NULL THEN
    RAISE EXCEPTION 'Expected a pinned, isolated PGlite fixture' USING ERRCODE='55000';
  END IF;
  IF NOT EXISTS (
    SELECT FROM pg_temp.rehearsal_archive_identity i
    WHERE i.rehearsal_commit='0e56c56be44440620a334ae1daad965c5b500600'
      AND i.archive_sha256='68f6317a2b31436a35d9654f7ba4e86849aa058575176b20e94eff50b87f4205'
  ) THEN RAISE EXCEPTION 'Archive artefact is not reviewed' USING ERRCODE='55000'; END IF;
END
$archived_enquiry_gate$;

-- Protect the prerequisite checks and exact write in one local SQL statement sequence.
LOCK TABLE public.organizations,public.organization_memberships,public.enquiries,public.enquiry_history,
  public.enquiry_triage_config,public.staff_invitations,public.invitation_generation,public.staff_invitation_delivery,
  private.client_invitation_generation,public.client_invitation_delivery IN SHARE ROW EXCLUSIVE MODE;

DO $scoped_archive_gate$
BEGIN
  IF (SELECT count(*) FROM pg_catalog.pg_policies
      WHERE schemaname='public' AND tablename IN ('enquiries','enquiry_history')) <> 2
    OR NOT EXISTS (
      SELECT FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='enquiries'
        AND policyname='enquiries_scoped_read' AND permissive='PERMISSIVE' AND cmd='SELECT'
        AND roles='{authenticated}'::name[] AND md5(qual)='ee255ab1d1a30f5cfde86ee02bbb9cc3'
    )
    OR NOT EXISTS (
      SELECT FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='enquiry_history'
        AND policyname='enquiry_history_scoped_read' AND permissive='PERMISSIVE' AND cmd='SELECT'
        AND roles='{authenticated}'::name[] AND md5(qual)='cf8ef4e8b729f63feb75fd139b1a09c2'
    )
    OR (SELECT md5(p.prosrc) FROM pg_catalog.pg_proc p
        WHERE p.oid=to_regprocedure('private.is_current_enquiry_cover(uuid)')) IS DISTINCT FROM '9cb1ae18c48b60220dcb32dd0dc7cb7e'
    OR (SELECT md5(p.prosrc) FROM pg_catalog.pg_proc p
        WHERE p.oid=to_regprocedure('private.has_org_role(uuid,public.portal_role[])')) IS DISTINCT FROM '81e80457ee23ff9e2941bc400792f0bb'
    OR (SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relname IN ('enquiries','enquiry_history') AND c.relrowsecurity)<>2 THEN
    RAISE EXCEPTION 'Archived enquiry scope or privilege shape drifted' USING ERRCODE='55000';
  END IF;

  IF EXISTS(SELECT FROM public.organization_memberships WHERE is_active AND role::text NOT IN ('administrator','director','coordinator','driver')) THEN
    RAISE EXCEPTION 'Active archived role is not resolved' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.staff_invitations WHERE status='pending' AND (expires_at IS NULL OR expires_at>current_timestamp)) THEN
    RAISE EXCEPTION 'A legacy pending invitation still belongs to the old issuer' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.invitation_generation WHERE status='generating' OR lease_until IS NOT NULL OR lease_token IS NOT NULL)
     OR EXISTS(SELECT FROM private.client_invitation_generation WHERE status='generating' OR lease_until IS NOT NULL OR lease_token IS NOT NULL) THEN
    RAISE EXCEPTION 'An invitation generator is unresolved' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT FROM public.staff_invitation_delivery WHERE delivery_status IN ('queued','processing','failed')
       OR lease_until IS NOT NULL OR lease_token IS NOT NULL
       OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL)))
     OR EXISTS(SELECT FROM public.client_invitation_delivery WHERE delivery_status IN ('queued','processing','failed')
       OR lease_until IS NOT NULL OR lease_token IS NOT NULL
       OR (delivery_status='accepted' AND (accepted_at IS NULL OR coalesce(trim(provider_id),'')='' OR token_hash IS NOT NULL))) THEN
    RAISE EXCEPTION 'An invitation delivery is unresolved' USING ERRCODE='23514';
  END IF;
END
$scoped_archive_gate$;

-- This existing read contract is still driven by the old authoritative memberships.
-- It uses text checks internally, not enum arguments or type literals in the policy tree.
-- No canonical role is inferred; those values are denied until audited provenance exists.
CREATE FUNCTION private.rehearsal_archived_enquiry_scope_v1(row_org uuid, assigned_member uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT row_org IS NOT NULL AND (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT FROM public.organization_memberships m
    WHERE m.organization_id=row_org AND m.user_id=(SELECT auth.uid()) AND m.is_active
      AND ((m.role::text IN ('administrator','director') AND (SELECT auth.jwt()->>'aal')='aal2')
        OR (m.role::text='coordinator' AND
          (m.id=assigned_member OR private.is_current_enquiry_cover(row_org))))
  );
$$;
REVOKE ALL ON FUNCTION private.rehearsal_archived_enquiry_scope_v1(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.rehearsal_archived_enquiry_scope_v1(uuid,uuid) TO authenticated;

-- Alter the actual archived policy. History still inherits it through the same parent join.
ALTER POLICY enquiries_scoped_read ON public.enquiries
  USING (private.rehearsal_archived_enquiry_scope_v1(organization_id,assigned_membership_id));
