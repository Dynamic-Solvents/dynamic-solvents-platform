-- Require a verified authenticator session before privileged client publication.
-- Rollback: restore the original function from 20261204181901_relink_share_audit.sql.
-- No data, ACLs, signatures or publication rules change.
BEGIN;
CREATE OR REPLACE FUNCTION public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor public.organization_memberships%rowtype;
  job public.operations_jobs%rowtype;
  doc uuid;
  result_id uuid;
  label text;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('admin', 'director', 'ops_controller', 'staff');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  if actor.role::text in ('admin','director') and coalesce((select auth.jwt())->>'aal','') <> 'aal2' then
    raise exception 'Authenticator required' using errcode='42501';
  end if;
  if command not in ('share', 'revoke_share') or command is null then
    result_id := private.wp0a_original_client_publication(actor_membership_id,command,payload);
    if command='link_job' then
      -- A transfer must not automatically publish anything to the new client,
      -- nor revive an old share if the job is linked back to the original client.
      with revoked as (
        update public.client_document_shares s set revoked_at=now()
        from private.client_document_share_metadata m, public.operations_jobs j
        where s.job_id=result_id and s.revoked_at is null and m.job_id=s.job_id and m.document_id=s.document_id
          and j.id=s.job_id and m.client_organization_id is distinct from j.client_organization_id
        returning m.id as share_id, s.document_id, s.job_id, s.revoked_at,
          m.client_organization_id as old_client, j.client_organization_id as new_client
      )
      insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,
        event_type,entity_type,entity_id,before_state,after_state)
      select actor.organization_id,actor.user_id,actor.id,'client.revoke_share_on_relink',
        'client_publication',share_id,
        jsonb_build_object('job_id',job_id,'document_id',document_id,'client_organization_id',old_client,'revoked_at',null),
        jsonb_build_object('job_id',job_id,'document_id',document_id,'client_organization_id',old_client,
          'relinked_to_client_organization_id',new_client,'revoked_at',revoked_at)
      from revoked;
    end if;
    return result_id;
  end if;
  select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid
    and organization_id=actor.organization_id and client_organization_id is not null
    and status <> 'draft' for update;
  if not found then raise exception 'Linked accepted job required' using errcode='P0002'; end if;
  if command='share' then
    label := trim(coalesce(payload->>'displayName',''));
    if length(label) not between 1 and 160 then raise exception 'Invalid display name'; end if;
    if not exists (select 1 from public.client_organizations c where c.id=job.client_organization_id
      and c.operator_organization_id=actor.organization_id and c.is_active) then
      raise exception 'Client unavailable' using errcode='P0002';
    end if;
    select d.id into doc from public.source_documents d
    join public.operations_job_documents l on l.job_id=job.id and l.document_id=d.id
      and l.organization_id=d.organization_id
    where d.id=(payload->>'documentId')::uuid and d.organization_id=actor.organization_id
      and d.status='verified' and d.scan_status='clean';
    if not found then raise exception 'Verified clean document linked to this job required' using errcode='P0002'; end if;
    insert into public.client_document_shares(job_id,document_id,shared_by)
    values(job.id,doc,actor.id)
    on conflict(job_id,document_id) do update
      set revoked_at=null,shared_by=excluded.shared_by,created_at=now();
    insert into private.client_document_share_metadata as m(job_id,document_id,client_organization_id,display_name)
    values(job.id,doc,job.client_organization_id,label)
    on conflict(job_id,document_id) do update set
      id=case when m.client_organization_id=excluded.client_organization_id then m.id else excluded.id end,
      client_organization_id=excluded.client_organization_id, display_name=excluded.display_name
    returning id into result_id;
  else
    update public.client_document_shares s set revoked_at=now()
    from private.client_document_share_metadata m
    where s.job_id=job.id and s.revoked_at is null and m.job_id=s.job_id and m.document_id=s.document_id
      and m.id=(payload->>'shareId')::uuid and m.client_organization_id=job.client_organization_id
    returning m.id into result_id;
    if not found then raise exception 'Share unavailable' using errcode='P0002'; end if;
  end if;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(actor.organization_id,actor.user_id,actor.id,'client.'||command,'client_publication',result_id,payload);
  return result_id;
end $function$;
COMMIT;
