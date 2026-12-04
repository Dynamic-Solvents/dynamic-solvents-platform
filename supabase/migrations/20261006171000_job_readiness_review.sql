-- Explain the current evidence gate without exposing source report content to clients.
create function public.get_operations_readiness_review(p_actor uuid, p_job uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; result jsonb;
begin
  a := private.phase6_staff(p_actor);
  if not exists(select 1 from public.operations_jobs where id = p_job and organization_id = a.organization_id) then
    raise exception 'Job unavailable' using errcode = 'P0002';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'evidence_current',
    (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l
      on l.organization_id = d.organization_id and l.document_id = d.id
      where d.id = f.source_document_id and d.organization_id = a.organization_id and l.job_id = p_job
        and d.status = 'verified' and d.scan_status = 'clean'))
    and (f.source_fact_id is null or exists(select 1 from public.source_verified_facts sf join public.source_report_imports r
      on r.id = sf.report_id and r.organization_id = sf.organization_id
      where sf.id = f.source_fact_id and sf.organization_id = a.organization_id and sf.movement_id = f.movement_id
        and sf.code = f.code and sf.revoked_at is null and r.scan_status = 'clean' and r.status in ('review', 'invalid')
        and (sf.row_id is null and r.status = 'invalid' or exists(select 1 from public.source_report_rows sr
          where sr.id = sf.row_id and sr.organization_id = a.organization_id and sr.report_id = r.id
            and sr.job_id = p_job and sr.review_status = 'matched'
            and not exists(select 1 from public.source_report_rows newer where newer.organization_id = a.organization_id
              and newer.supersedes_row_id = sr.id and newer.review_status = 'matched'))))
    ))), '[]'::jsonb) into result
  from public.operations_readiness_facts f join public.operations_movements m
    on m.id = f.movement_id and m.organization_id = f.organization_id
  where f.organization_id = a.organization_id and m.job_id = p_job and f.revoked_at is null;
  return result;
end $$;
revoke all on function public.get_operations_readiness_review(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_operations_readiness_review(uuid, uuid) to service_role;
