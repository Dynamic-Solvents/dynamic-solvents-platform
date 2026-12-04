-- AR-03: keep the five-field job share as the canonical record.
-- Keep the original jobs table as an inaccessible rollback/backfill snapshot,
-- alongside the existing private shipment-based archive.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'client_document_shares'
      and column_name = 'shared_at'
  ) then
    alter table public.client_document_shares rename constraint client_document_shares_pkey to wp0a_job_share_archive_pkey;
    alter table public.client_document_shares rename to wp0a_job_share_archive;
    alter table public.wp0a_job_share_archive set schema private;
    revoke all on private.wp0a_job_share_archive from public, anon, authenticated, service_role;
  end if;
  if to_regprocedure('private.wp0a_original_client_publication(uuid,text,jsonb)') is null then
    alter function public.command_client_publication(uuid,text,jsonb) rename to wp0a_original_client_publication;
    alter function public.wp0a_original_client_publication(uuid,text,jsonb) set schema private;
    revoke all on function private.wp0a_original_client_publication(uuid,text,jsonb) from public, anon, authenticated, service_role;
  end if;
end $$;

create table if not exists public.client_document_shares (
  job_id uuid not null references public.operations_jobs(id),
  document_id uuid not null references public.source_documents(id),
  shared_by uuid not null references public.organization_memberships(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (job_id, document_id)
);
alter table public.client_document_shares enable row level security;
revoke all on public.client_document_shares from public, anon, authenticated, service_role;

-- A projection needs the opaque ID used by existing links, its approved label,
-- and the client of record at publication time (not a newly assigned client).
create table if not exists private.client_document_share_metadata (
  job_id uuid not null,
  document_id uuid not null,
  id uuid not null unique default gen_random_uuid(),
  client_organization_id uuid not null references public.client_organizations(id),
  display_name text not null check (length(trim(display_name)) between 1 and 160),
  primary key (job_id, document_id),
  foreign key (job_id, document_id)
    references public.client_document_shares(job_id, document_id) on delete cascade
);
alter table private.client_document_share_metadata enable row level security;
revoke all on private.client_document_share_metadata from public, anon, authenticated, service_role;
create index if not exists client_document_shares_document_idx
  on public.client_document_shares(document_id);
create index if not exists client_document_share_metadata_client_idx
  on private.client_document_share_metadata(client_organization_id, job_id);

-- On re-execution, do not resurrect archived shares or overwrite current state.
do $$
begin
  if to_regclass('private.wp0a_job_share_archive') is not null
     and obj_description(to_regclass('private.wp0a_job_share_archive'), 'pg_class')
         is distinct from 'WP-0a: backfill applied' then
    -- Existing job-based records win, even if archived rather than migrated.
    with candidates as (
      select s.* from private.wp0a_job_share_archive s
      join public.operations_jobs j on j.id=s.job_id and j.organization_id=s.operator_organization_id
        and j.client_organization_id=s.client_organization_id and j.status <> 'draft'
      join public.operations_job_documents l on l.job_id=s.job_id and l.document_id=s.document_id
        and l.organization_id=s.operator_organization_id
      join public.source_documents d on d.id=s.document_id and d.organization_id=s.operator_organization_id
        and d.status='verified' and d.scan_status='clean'
    ), inserted as (
      insert into public.client_document_shares(job_id,document_id,shared_by,created_at,revoked_at)
      select job_id,document_id,shared_by,shared_at,revoked_at from candidates
      on conflict do nothing returning job_id,document_id
    )
    insert into private.client_document_share_metadata(job_id,document_id,id,client_organization_id,display_name)
    select c.job_id,c.document_id,c.id,c.client_organization_id,c.display_name from candidates c
    join inserted i using(job_id,document_id);

    with pairs as (
      select s.*, j.id as job_id, a.revoked_at as access_revoked_at,
        count(*) over (partition by s.id) as match_count
      from private.client_document_shares s
      join public.shipment_client_access a on a.id=s.shipment_client_access_id
        and a.operator_organization_id=s.operator_organization_id
        and a.client_organization_id=s.client_organization_id
      join public.operations_jobs j on j.shipment_id=a.shipment_id and j.organization_id=s.operator_organization_id
        and j.client_organization_id=s.client_organization_id and j.status <> 'draft'
      join public.operations_job_documents l on l.job_id=j.id and l.document_id=s.source_document_id
        and l.organization_id=s.operator_organization_id
      join public.source_documents d on d.id=s.source_document_id and d.organization_id=s.operator_organization_id
        and d.status='verified' and d.scan_status='clean'
    ), candidates as (
      select p.* from pairs p
      where match_count=1 and length(trim(p.display_name)) between 1 and 160
        and not exists (select 1 from private.wp0a_job_share_archive s
          where s.job_id=p.job_id and s.document_id=p.source_document_id)
    ), inserted as (
      insert into public.client_document_shares(job_id,document_id,shared_by,created_at,revoked_at)
      select job_id,source_document_id,granted_by_membership_id,granted_at,coalesce(revoked_at,access_revoked_at)
      from candidates on conflict do nothing returning job_id,document_id
    )
    insert into private.client_document_share_metadata(job_id,document_id,id,client_organization_id,display_name)
    select c.job_id,c.source_document_id,c.id,c.client_organization_id,trim(c.display_name)
    from candidates c join inserted i on i.job_id=c.job_id and i.document_id=c.source_document_id;
    comment on table private.wp0a_job_share_archive is 'WP-0a: backfill applied';
  end if;
end $$;

-- Keep the auth/tenant check inside SQL: the definer only returns whether the
-- caller may read this already-approved, still-linked document.
create or replace function private.can_read_client_document_share(p_job uuid, p_document uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1
    from private.client_document_share_metadata m
    join public.client_document_shares s on s.job_id=m.job_id and s.document_id=m.document_id and s.revoked_at is null
    join public.operations_jobs j on j.id=m.job_id and j.client_organization_id=m.client_organization_id
    join public.client_organizations c on c.id=m.client_organization_id
      and c.operator_organization_id=j.organization_id and c.is_active
    join public.operations_job_documents l on l.organization_id=j.organization_id
      and l.job_id=m.job_id and l.document_id=m.document_id
    join public.source_documents d on d.id=m.document_id and d.organization_id=j.organization_id
      and d.status='verified' and d.scan_status='clean'
    where m.job_id=p_job and m.document_id=p_document and j.status <> 'draft'
      and private.has_active_client_membership(m.client_organization_id)
  );
$$;
revoke all on function private.can_read_client_document_share(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function private.can_read_client_document_share(uuid,uuid) to authenticated;

drop policy if exists client_document_shares_member_read on public.client_document_shares;
create policy client_document_shares_member_read on public.client_document_shares
for select to authenticated using (
  revoked_at is null and private.can_read_client_document_share(job_id,document_id)
);

-- Owner-backed projection deliberately duplicates the client guard: callers
-- receive only these fields, never the table, internal share actor, or storage metadata.
create or replace view public.client_document_share_projection with (security_barrier = true) as
select m.id, j.organization_id as operator_organization_id, m.client_organization_id,
  s.job_id, s.document_id, m.display_name, s.created_at as shared_at
from public.client_document_shares s
join private.client_document_share_metadata m using (job_id, document_id)
join public.operations_jobs j on j.id=s.job_id
where s.revoked_at is null and private.can_read_client_document_share(s.job_id,s.document_id);
revoke all on public.client_document_share_projection from public, anon, authenticated, service_role;
grant select on public.client_document_share_projection to authenticated;

create or replace function public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor public.organization_memberships%rowtype;
  job public.operations_jobs%rowtype;
  doc uuid;
  result_id uuid;
  label text;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('administrator','director_manager','operations_controller','coordinator','portal_admin','staff');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  if command not in ('share','revoke_share') or command is null then
    result_id := private.wp0a_original_client_publication(actor_membership_id,command,payload);
    if command='link_job' then
      -- A transfer must not automatically publish anything to the new client,
      -- nor revive an old share if the job is linked back to the original client.
      update public.client_document_shares s set revoked_at=now()
      from private.client_document_share_metadata m, public.operations_jobs j
      where s.job_id=result_id and s.revoked_at is null and m.job_id=s.job_id and m.document_id=s.document_id
        and j.id=s.job_id and m.client_organization_id is distinct from j.client_organization_id;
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
end $$;
revoke all on function public.command_client_publication(uuid,text,jsonb) from public, anon;
grant execute on function public.command_client_publication(uuid,text,jsonb) to authenticated;

-- Rollback SQL (only before accepting new share writes; otherwise reconcile
-- the preserved WP-0a snapshot and audit history first). Revert the three app
-- reader changes in the same release window; stop share writes during rollback.
-- BEGIN;
-- DROP VIEW public.client_document_share_projection;
-- DROP POLICY client_document_shares_member_read ON public.client_document_shares;
-- DROP FUNCTION private.can_read_client_document_share(uuid,uuid);
-- DROP FUNCTION public.command_client_publication(uuid,text,jsonb);
-- ALTER FUNCTION private.wp0a_original_client_publication(uuid,text,jsonb) SET SCHEMA public;
-- ALTER FUNCTION public.wp0a_original_client_publication(uuid,text,jsonb) RENAME TO command_client_publication;
-- GRANT EXECUTE ON FUNCTION public.command_client_publication(uuid,text,jsonb) TO authenticated;
-- ALTER TABLE private.client_document_share_metadata RENAME TO wp0a_rollback_share_metadata;
-- ALTER TABLE public.client_document_shares RENAME CONSTRAINT client_document_shares_pkey TO wp0a_rollback_job_shares_pkey;
-- ALTER TABLE public.client_document_shares RENAME TO wp0a_rollback_job_shares;
-- ALTER TABLE public.wp0a_rollback_job_shares SET SCHEMA private;
-- ALTER TABLE private.wp0a_job_share_archive SET SCHEMA public;
-- ALTER TABLE public.wp0a_job_share_archive RENAME TO client_document_shares;
-- GRANT ALL ON public.client_document_shares TO service_role;
-- COMMIT;
