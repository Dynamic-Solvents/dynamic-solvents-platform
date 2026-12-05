-- WP-5. The refusal audit and result commit together; the HTTP adapter
-- converts the structured refusal to an error after commit.
BEGIN;
create function private.wp5_missing_readiness(m public.operations_movements,j public.operations_jobs) returns text[]
language plpgsql security definer set search_path='' as $$
declare required_codes text[]:=array['cargo_checked']; required_code text; missing text[]:=ARRAY[]::text[];
begin
 if j.direction='import' and j.service_type in ('containerised','reefer') then
   required_codes:=required_codes||array['carrier_release','customs_cleared','terminal_available'];
 elsif j.direction='export' and j.service_type in ('containerised','reefer') then
   required_codes:=required_codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance'];
 end if;
 if j.service_type='reefer' or 'reefer'=any(m.handling_requirements) or 'reefer'=any(j.handling_requirements) then required_codes:=required_codes||array['reefer_setpoint']; end if;
 if 'dangerous_goods'=any(m.handling_requirements) or 'dangerous_goods'=any(j.handling_requirements) then required_codes:=required_codes||array['dangerous_goods_docs']; end if;
 if 'bonded'=any(m.handling_requirements) or 'bonded'=any(j.handling_requirements) then required_codes:=required_codes||array['bonded_docs']; end if;
 foreach required_code in array required_codes loop
   if not exists(select 1 from public.operations_readiness_facts f where f.organization_id=m.organization_id and f.movement_id=m.id and f.code=required_code and f.revoked_at is null
      and (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l
        on l.organization_id=d.organization_id and l.document_id=d.id
        where d.id=f.source_document_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean')))
   then missing:=array_append(missing,required_code); end if;
 end loop;
 return missing;
end $$;


CREATE OR REPLACE FUNCTION private.phase6_requirements_met(m public.operations_movements,j public.operations_jobs)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT cardinality(private.wp5_missing_readiness(m,j))=0;
$$;
REVOKE ALL ON FUNCTION private.wp5_missing_readiness(public.operations_movements,public.operations_jobs)
  FROM PUBLIC,anon,authenticated,service_role;

-- Hide the historical implementation from RPC consumers, while preserving
-- its transition/audit code. All public dispatch calls pass the new guard.
ALTER FUNCTION public.command_operations_movement(uuid,uuid,integer,integer,text) SET SCHEMA private;
ALTER FUNCTION private.command_operations_movement(uuid,uuid,integer,integer,text) RENAME TO wp5_apply_movement_command;
REVOKE ALL ON FUNCTION private.wp5_apply_movement_command(uuid,uuid,integer,integer,text)
  FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.dispatch_movement(p_actor uuid,p_movement uuid,p_expected_movement_version integer,
  p_expected_job_version integer,p_mfa boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a public.organization_memberships; m public.operations_movements; j public.operations_jobs;
  missing text[]:=ARRAY[]::text[]; code text; result jsonb; scoped boolean:=false;
BEGIN
  SELECT * INTO a FROM public.organization_memberships WHERE id=p_actor AND is_active FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('accepted',false,'code','unavailable'); END IF;
  SELECT * INTO m FROM public.operations_movements WHERE id=p_movement AND organization_id=a.organization_id;
  scoped:=FOUND;
  IF a.role NOT IN ('admin','ops_controller') OR (a.role='admin' AND p_mfa IS NOT TRUE) THEN
    code:='forbidden';
  ELSIF NOT scoped THEN
    code:='unavailable';
  ELSE
    SELECT * INTO j FROM public.operations_jobs WHERE id=m.job_id AND organization_id=a.organization_id FOR UPDATE;
    SELECT * INTO m FROM public.operations_movements WHERE id=p_movement AND organization_id=a.organization_id FOR UPDATE;
    IF j.id IS NULL OR m.id IS NULL OR m.job_id<>j.id THEN code:='unavailable';
    ELSIF p_expected_movement_version IS DISTINCT FROM m.version OR p_expected_job_version IS DISTINCT FROM j.version THEN
      code:='stale';
    ELSE
      -- Keep evidence and active assignment stable through the transition.
      PERFORM f.id FROM public.operations_readiness_facts f WHERE f.movement_id=m.id AND f.organization_id=a.organization_id FOR SHARE;
      PERFORM d.id FROM public.source_documents d JOIN public.operations_job_documents l
        ON l.organization_id=d.organization_id AND l.document_id=d.id
        WHERE l.job_id=j.id AND l.organization_id=j.organization_id FOR SHARE OF d,l;
      PERFORM x.id FROM public.movement_access x WHERE x.movement_id=m.id AND x.organization_id=a.organization_id
        AND x.revoked_at IS NULL AND x.expires_at>clock_timestamp() FOR SHARE;
      missing:=private.wp5_missing_readiness(m,j);
      IF cardinality(missing)>0 THEN code:='readiness_missing';
      ELSIF m.status<>'ready' OR j.status IN ('draft','closed','cancelled') THEN code:='sign_off_required';
      ELSIF NOT EXISTS (SELECT FROM public.movement_access x WHERE x.movement_id=m.id
        AND x.organization_id=a.organization_id AND x.revoked_at IS NULL AND x.expires_at>clock_timestamp()) THEN code:='assignment_required';
      ELSE
        result:=private.wp5_apply_movement_command(a.id,m.id,m.version,j.version,'dispatch');
        RETURN jsonb_build_object('accepted',true,'movement',result);
      END IF;
    END IF;
  END IF;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata)
  VALUES(a.organization_id,a.user_id,a.id,'operations_movement.dispatch_refused','operations_movement',
    CASE WHEN scoped THEN m.id END,jsonb_build_object('reason',code,'missing',missing));
  RETURN jsonb_build_object('accepted',false,'code',code,'missing',missing);
END $$;
REVOKE ALL ON FUNCTION public.dispatch_movement(uuid,uuid,integer,integer,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.dispatch_movement(uuid,uuid,integer,integer,boolean) TO service_role;

CREATE FUNCTION public.command_operations_movement(p_actor uuid,p_movement uuid,p_expected_movement_version integer,
  p_expected_job_version integer,p_command text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
  IF p_command IS DISTINCT FROM 'dispatch' THEN
    RETURN private.wp5_apply_movement_command(p_actor,p_movement,p_expected_movement_version,p_expected_job_version,p_command);
  END IF;
  -- A legacy caller cannot supply evidence of an authenticated MFA session.
  result:=public.dispatch_movement(p_actor,p_movement,p_expected_movement_version,p_expected_job_version,false);
  RETURN CASE WHEN (result->>'accepted')::boolean THEN result->'movement' ELSE result END;
END $$;
REVOKE ALL ON FUNCTION public.command_operations_movement(uuid,uuid,integer,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.command_operations_movement(uuid,uuid,integer,integer,text) TO service_role;

-- The board receives only a fact-code checklist and assignment presence.
-- No token fields, customer payload, or report evidence reach the staff projection.
CREATE FUNCTION private.wp5_dispatch_summary(p_org uuid,p_movement uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('missing',private.wp5_missing_readiness(m,j),
    'assigned',EXISTS(SELECT FROM public.movement_access a WHERE a.organization_id=p_org AND a.movement_id=m.id
      AND a.revoked_at IS NULL AND a.expires_at>now()))
  FROM public.operations_movements m JOIN public.operations_jobs j ON j.id=m.job_id AND j.organization_id=m.organization_id
  WHERE m.id=p_movement AND m.organization_id=p_org AND private.wp4_staff_scope(p_org);
$$;
REVOKE ALL ON FUNCTION private.wp5_dispatch_summary(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp5_dispatch_summary(uuid,uuid) TO authenticated;
CREATE VIEW public.wp5_dispatch_board WITH (security_invoker=true,security_barrier=true) AS
SELECT m.organization_id,m.id,m.sequence_number,m.status,m.version AS movement_version,j.version AS job_version,
 j.job_number,j.owner,j.backup,m.vehicle_reference,private.wp5_dispatch_summary(m.organization_id,m.id) AS readiness
FROM public.operations_movements m JOIN public.wp4_staff_jobs j ON j.id=m.job_id AND j.organization_id=m.organization_id
WHERE m.status IN ('planned','ready','dispatched') AND j.status NOT IN ('draft','closed','cancelled');
REVOKE ALL ON public.wp5_dispatch_board FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.wp5_dispatch_board TO authenticated;
COMMIT;
