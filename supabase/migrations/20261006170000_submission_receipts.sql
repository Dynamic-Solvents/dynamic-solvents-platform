-- Keep a logical submission and its business changes in the same transaction.
-- Receipts are private and never deleted on ordinary resource edits/revocation.
create table private.submission_receipts (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  operation text not null check (operation in ('operations.job.create','operations.charge.record','client.request.create','client.publication')),
  submission_id uuid not null,
  payload_fingerprint text not null check (payload_fingerprint ~ '^[0-9a-f]{64}$'),
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id, operation, submission_id)
);
alter table private.submission_receipts enable row level security;
revoke all on private.submission_receipts from public, anon, authenticated, service_role;

create function private.submission_fingerprint(p_payload jsonb)
returns text language sql immutable set search_path = '' as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_payload::text, 'UTF8')), 'hex');
$$;

-- A transaction-scoped per-key lock covers first attempts as well as retries.
-- Hash collisions only serialize unrelated requests; the full primary key and
-- fingerprint remain authoritative. The lock is released on commit/rollback.
create function private.replay_submission(p_org uuid, p_user uuid, p_operation text,
  p_submission uuid, p_fingerprint text)
returns jsonb language plpgsql set search_path = '' as $$
declare prior private.submission_receipts;
begin
  if p_org is null or p_user is null or p_submission is null or p_fingerprint is null
    or p_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid submission identity' using errcode = 'PT400';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    p_org::text || ':' || p_user::text || ':' || p_operation || ':' || p_submission::text, 0));
  select * into prior from private.submission_receipts
    where organization_id = p_org and user_id = p_user and operation = p_operation and submission_id = p_submission;
  if found then
    if prior.payload_fingerprint <> p_fingerprint then
      raise exception 'Submission input conflict' using errcode = 'PT409';
    end if;
    return prior.result || jsonb_build_object('replayed', true);
  end if;
  return null;
end;
$$;

create function private.complete_submission(p_org uuid, p_user uuid, p_operation text,
  p_submission uuid, p_fingerprint text, p_result jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  insert into private.submission_receipts(organization_id,user_id,operation,submission_id,payload_fingerprint,result)
    values (p_org,p_user,p_operation,p_submission,p_fingerprint,p_result);
  return p_result || jsonb_build_object('replayed', false);
end;
$$;

create function public.submit_operations_job(p_actor uuid, p_submission_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships; normalized jsonb; fingerprint text; replay jsonb; job jsonb;
begin
  actor := private.phase6_staff(p_actor);
  normalized := jsonb_build_object(
    'clientName',trim(p_input->>'clientName'), 'customerReference',nullif(trim(p_input->>'customerReference'),''),
    'serviceType',p_input->>'serviceType', 'direction',p_input->>'direction', 'cargoSummary',trim(p_input->>'cargoSummary'),
    'containerReference',nullif(trim(p_input->>'containerReference'),''),
    'primaryOwnerId',(p_input->>'primaryOwnerId')::uuid, 'backupOwnerId',(p_input->>'backupOwnerId')::uuid,
    'handlingRequirements',coalesce((select jsonb_agg(value order by value) from
      (select distinct value from jsonb_array_elements_text(coalesce(p_input->'handlingRequirements','[]'::jsonb))) requirements),'[]'::jsonb),
    'stops',coalesce((select jsonb_agg(jsonb_build_object('type',stop->>'type','name',trim(stop->>'name'),'address',trim(stop->>'address')) order by position)
      from jsonb_array_elements(p_input->'stops') with ordinality route(stop,position)),'[]'::jsonb)
  );
  fingerprint := private.submission_fingerprint(jsonb_build_object('v',1,'input',normalized));
  replay := private.replay_submission(actor.organization_id,actor.user_id,'operations.job.create',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  job := public.create_operations_job(p_actor,normalized);
  return private.complete_submission(actor.organization_id,actor.user_id,'operations.job.create',p_submission_id,fingerprint,
    jsonb_build_object('job',job));
end;
$$;

create function public.submit_operations_charge(p_actor uuid, p_submission_id uuid, p_job uuid,
  p_movement uuid, p_amount_minor bigint, p_currency text, p_document uuid, p_description text, p_supersedes uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships; fingerprint text; replay jsonb; result_id uuid;
begin
  actor := private.phase6_staff(p_actor);
  fingerprint := private.submission_fingerprint(jsonb_build_object('v',1,'jobId',p_job,'movementId',p_movement,
    'amountMinor',p_amount_minor,'currency',upper(trim(p_currency)),'documentId',p_document,
    'description',trim(p_description),'supersedesId',p_supersedes));
  replay := private.replay_submission(actor.organization_id,actor.user_id,'operations.charge.record',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  result_id := public.record_operations_charge(p_actor,p_job,p_movement,p_amount_minor,upper(trim(p_currency)),
    p_document,trim(p_description),p_supersedes);
  return private.complete_submission(actor.organization_id,actor.user_id,'operations.charge.record',p_submission_id,fingerprint,
    jsonb_build_object('id',result_id));
end;
$$;

create function public.submit_client_request(p_user uuid, p_operator uuid, p_client uuid,
  p_submission_id uuid, p_reference text, p_details text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare fingerprint text; replay jsonb; created public.client_requests;
begin
  if not exists(select 1 from public.client_memberships membership join public.client_organizations client
    on client.operator_organization_id=membership.operator_organization_id and client.id=membership.client_organization_id
    where membership.user_id=p_user and membership.operator_organization_id=p_operator and membership.client_organization_id=p_client
      and membership.is_active and membership.revoked_at is null and client.is_active) then
    raise exception 'Client access required' using errcode='42501';
  end if;
  fingerprint := private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,
    'reference',trim(p_reference),'details',trim(p_details)));
  replay := private.replay_submission(p_operator,p_user,'client.request.create',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  insert into public.client_requests(operator_organization_id,client_organization_id,submitted_by,reference,details)
    values(p_operator,p_client,p_user,trim(p_reference),trim(p_details)) returning * into created;
  return private.complete_submission(p_operator,p_user,'client.request.create',p_submission_id,fingerprint,
    jsonb_build_object('request',jsonb_build_object('id',created.id,'reference',created.reference,'status',created.status,'created_at',created.created_at)));
end;
$$;

create function public.submit_client_publication(p_actor uuid, p_submission_id uuid, p_command text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare actor public.organization_memberships; normalized jsonb; fingerprint text; replay jsonb; result_id uuid;
begin
  -- Authorize before replay: a historical receipt never restores access.
  select * into actor from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  if actor.role::text in ('administrator','portal_admin','director_manager') and coalesce(auth.jwt()->>'aal','') <> 'aal2' then
    raise exception 'Authenticator required' using errcode='42501';
  end if;
  normalized := jsonb_build_object('command',p_command,'jobId',(p_payload->>'jobId')::uuid);
  if p_command='link_job' then
    normalized := normalized || jsonb_build_object('clientId',(p_payload->>'clientId')::uuid,'requestId',nullif(p_payload->>'requestId','')::uuid);
  elsif p_command='milestone' then
    normalized := normalized || jsonb_build_object('label',trim(p_payload->>'label'),
      'occurredAt',nullif(p_payload->>'occurredAt','')::timestamptz,'confirmedEtaAt',nullif(p_payload->>'confirmedEtaAt','')::timestamptz);
  elsif p_command='share' then
    normalized := normalized || jsonb_build_object('documentId',(p_payload->>'documentId')::uuid,'displayName',trim(p_payload->>'displayName'));
  elsif p_command='revoke_share' then
    normalized := normalized || jsonb_build_object('shareId',(p_payload->>'shareId')::uuid);
  else raise exception 'Invalid publication command' using errcode='PT400'; end if;
  fingerprint := private.submission_fingerprint(jsonb_build_object('v',1,'input',normalized));
  replay := private.replay_submission(actor.organization_id,actor.user_id,'client.publication',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  -- The existing RPC retains its AAL2, accepted-job, client, clean-source and
  -- job-document provenance checks, and writes its audit in this transaction.
  result_id := public.command_client_publication(p_actor,p_command,normalized);
  return private.complete_submission(actor.organization_id,actor.user_id,'client.publication',p_submission_id,fingerprint,
    jsonb_build_object('id',result_id));
end;
$$;

revoke all on function private.submission_fingerprint(jsonb),
  private.replay_submission(uuid,uuid,text,uuid,text),private.complete_submission(uuid,uuid,text,uuid,text,jsonb)
  from public,anon,authenticated,service_role;
revoke all on function public.submit_operations_job(uuid,uuid,jsonb),
  public.submit_operations_charge(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid),
  public.submit_client_request(uuid,uuid,uuid,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.submit_operations_job(uuid,uuid,jsonb),
  public.submit_operations_charge(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid),
  public.submit_client_request(uuid,uuid,uuid,uuid,text,text) to service_role;
revoke all on function public.submit_client_publication(uuid,uuid,text,jsonb) from public,anon,service_role;
grant execute on function public.submit_client_publication(uuid,uuid,text,jsonb) to authenticated;
