alter table private.submission_receipts drop constraint submission_receipts_operation_check;
alter table private.submission_receipts add constraint submission_receipts_operation_check check(operation in ('operations.job.create','operations.charge.record','client.request.create','client.publication','client.invitation','outsourcing'));
-- Private operational partner records and revision-bound Director decisions.
-- No partner platform memberships or implicit dispatch permission.
create table public.operations_partners (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(trim(name)) between 2 and 160),
 contact_name text not null check(length(trim(contact_name)) between 2 and 160),
 contact_email text not null check(length(contact_email)<=254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 verified_at timestamptz, verified_by uuid references public.organization_memberships(id), active boolean not null default true,
 created_at timestamptz not null default now(), unique(organization_id,id),
 check((verified_at is null)=(verified_by is null))
);
create index operations_partners_org_idx on public.operations_partners(organization_id,created_at desc);
create table public.operations_outsourcing (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 movement_id uuid not null, partner_id uuid not null, revision integer not null default 1 check(revision>0),
 amount_minor bigint not null check(amount_minor>0 and amount_minor<=9007199254740991), currency text not null check(currency ~ '^[A-Z]{3}$'),
 requested_pickup timestamptz not null, scope text not null check(length(trim(scope)) between 10 and 2000),
 change_summary text not null check(length(trim(change_summary)) between 3 and 1000),
 source_document_id uuid not null,
 status text not null default 'awaiting_review' check(status in ('awaiting_review','approved','changes_requested','rejected')),
 created_by uuid not null references public.organization_memberships(id), decided_by uuid references public.organization_memberships(id),
 decision_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,id),
 foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),
 foreign key(organization_id,partner_id) references public.operations_partners(organization_id,id),
 foreign key(organization_id,source_document_id) references public.source_documents(organization_id,id)
);
create index operations_outsourcing_org_idx on public.operations_outsourcing(organization_id,status,created_at desc);
-- Append-only revision/decision snapshots. Direct clients have no table privileges.
create table public.operations_outsourcing_history (
 id uuid primary key default gen_random_uuid(), proposal_id uuid not null references public.operations_outsourcing(id),
 organization_id uuid not null references public.organizations(id), revision integer not null,
 action text not null, actor_membership_id uuid not null references public.organization_memberships(id),
 snapshot jsonb not null, created_at timestamptz not null default now()
);
create trigger outsourcing_history_immutable before update or delete on public.operations_outsourcing_history for each row execute function private.reject_mutation();
alter table public.operations_partners enable row level security;
alter table public.operations_outsourcing enable row level security;
alter table public.operations_outsourcing_history enable row level security;
revoke all on public.operations_partners,public.operations_outsourcing,public.operations_outsourcing_history from public,anon,authenticated;
grant select on public.operations_partners,public.operations_outsourcing,public.operations_outsourcing_history to service_role;

create function public.submit_outsourcing(p_actor uuid,p_submission_id uuid,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; proposal public.operations_outsourcing; partner public.operations_partners;
 operation text := p_input->>'action'; fingerprint text; replay jsonb; result_id uuid; movement public.operations_movements;
begin
 actor:=private.phase6_staff(p_actor);
 if actor.role::text not in ('administrator','director','coordinator') then raise exception 'Staff required' using errcode='42501'; end if;
 -- Serialize this small command domain in a consistent order before row locks.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('outsourcing:'||actor.organization_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(actor.organization_id,actor.user_id,'outsourcing',p_submission_id,fingerprint);
 if replay is not null then return replay; end if;
 if operation='partner' then
   if actor.role::text not in ('administrator','coordinator') then raise exception 'Preparation access required' using errcode='42501'; end if;
   insert into public.operations_partners(organization_id,name,contact_name,contact_email)
    values(actor.organization_id,trim(p_input->>'name'),trim(p_input->>'contactName'),lower(trim(p_input->>'email'))) returning id into result_id;
 elsif operation='verify_partner' then
   if actor.role::text<>'administrator' then raise exception 'Administrator required' using errcode='42501'; end if;
   update public.operations_partners set verified_at=now(),verified_by=actor.id
    where id=(p_input->>'id')::uuid and organization_id=actor.organization_id and active returning id into result_id;
   if result_id is null then raise exception 'Partner unavailable' using errcode='P0002'; end if;
 elsif operation in ('create','revise') then
   if actor.role::text not in ('administrator','coordinator') then raise exception 'Preparation access required' using errcode='42501'; end if;
   select * into partner from public.operations_partners where id=(p_input->>'partnerId')::uuid and organization_id=actor.organization_id and active and verified_at is not null for share;
   if not found then raise exception 'Verified partner required' using errcode='23514'; end if;
   select * into movement from public.operations_movements where id=(p_input->>'movementId')::uuid and organization_id=actor.organization_id for update;
   if not found or movement.status in ('dispatched','completed','closed','cancelled') then raise exception 'Movement unavailable for appointment' using errcode='23514'; end if;
   if not exists(select 1 from public.source_documents d join public.operations_job_documents j on j.organization_id=d.organization_id and j.document_id=d.id
     where d.id=(p_input->>'sourceDocumentId')::uuid and d.organization_id=actor.organization_id and d.status='verified' and d.scan_status='clean' and j.job_id=movement.job_id) then
     raise exception 'A verified quotation linked to this shipment is required' using errcode='23514'; end if;
   if operation='create' then
     insert into public.operations_outsourcing(organization_id,movement_id,partner_id,amount_minor,currency,requested_pickup,scope,change_summary,source_document_id,created_by)
       values(actor.organization_id,movement.id,partner.id,(p_input->>'amountMinor')::bigint,p_input->>'currency',(p_input->>'requestedPickup')::timestamptz,
         trim(p_input->>'scope'),trim(p_input->>'changeSummary'),(p_input->>'sourceDocumentId')::uuid,actor.id) returning * into proposal;
   else
     select * into proposal from public.operations_outsourcing where id=(p_input->>'id')::uuid and organization_id=actor.organization_id for update;
     if not found or proposal.revision is distinct from (p_input->>'revision')::integer then raise exception 'Proposal changed' using errcode='40001'; end if;
     update public.operations_outsourcing set movement_id=movement.id,partner_id=partner.id,revision=revision+1,
       amount_minor=(p_input->>'amountMinor')::bigint,currency=p_input->>'currency',requested_pickup=(p_input->>'requestedPickup')::timestamptz,
       scope=trim(p_input->>'scope'),change_summary=trim(p_input->>'changeSummary'),source_document_id=(p_input->>'sourceDocumentId')::uuid,
       status='awaiting_review',decided_by=null,decision_note=null,updated_at=now() where id=proposal.id returning * into proposal;
   end if;
   result_id:=proposal.id;
 elsif operation in ('approve','reject','request_changes') then
   if actor.role::text<>'director' then raise exception 'Director approval required' using errcode='42501'; end if;
   select * into proposal from public.operations_outsourcing where id=(p_input->>'id')::uuid and organization_id=actor.organization_id for update;
   if not found or proposal.revision is distinct from (p_input->>'revision')::integer or proposal.status<>'awaiting_review' then raise exception 'Proposal changed' using errcode='40001'; end if;
   if operation in ('reject','request_changes') and length(trim(coalesce(p_input->>'note','')))<3 then raise exception 'A reason is required' using errcode='22023'; end if;
   -- Serialize against dispatch and revalidate the live quotation association.
   select * into movement from public.operations_movements where id=proposal.movement_id and organization_id=actor.organization_id for update;
   if not found or movement.status in ('dispatched','completed','closed','cancelled') then raise exception 'Movement unavailable for appointment' using errcode='23514'; end if;
   if operation='approve' and not exists(select 1 from public.operations_job_documents where organization_id=actor.organization_id and job_id=movement.job_id and document_id=proposal.source_document_id) then
     raise exception 'Quotation no longer linked to shipment' using errcode='23514'; end if;
   if operation='approve' then
     perform 1 from public.operations_partners where id=proposal.partner_id and organization_id=actor.organization_id and active and verified_at is not null for share;
     if not found then raise exception 'Partner no longer verified' using errcode='23514'; end if;
     perform 1 from public.source_documents d join public.operations_job_documents j on j.organization_id=d.organization_id and j.document_id=d.id
       where d.id=proposal.source_document_id and d.organization_id=actor.organization_id and d.status='verified' and d.scan_status='clean' and j.job_id=movement.job_id for share of d,j;
     if not found then raise exception 'Quotation no longer verified and linked' using errcode='23514'; end if;
   end if;
   -- Revalidate partner and reviewed quotation at decision time.
   if operation='approve' and (not exists(select 1 from public.operations_partners where id=proposal.partner_id and organization_id=actor.organization_id and active and verified_at is not null)
     or not exists(select 1 from public.source_documents where id=proposal.source_document_id and organization_id=actor.organization_id and status='verified' and scan_status='clean')) then
     raise exception 'Partner and quotation must remain verified' using errcode='23514'; end if;
   update public.operations_outsourcing set status=case operation when 'approve' then 'approved' when 'reject' then 'rejected' else 'changes_requested' end,
     decided_by=actor.id,decision_note=nullif(trim(p_input->>'note'),''),updated_at=now() where id=proposal.id returning * into proposal;
   result_id:=proposal.id;
 else raise exception 'Unsupported outsourcing command' using errcode='22023';
 end if;
 if proposal.id is not null then
   insert into public.operations_outsourcing_history(proposal_id,organization_id,revision,action,actor_membership_id,snapshot)
    values(proposal.id,actor.organization_id,proposal.revision,operation,actor.id,to_jsonb(proposal));
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata)
  values(actor.organization_id,actor.user_id,actor.id,'outsourcing.'||operation,'outsourcing',result_id,jsonb_build_object('revision',proposal.revision));
 return private.complete_submission(actor.organization_id,actor.user_id,'outsourcing',p_submission_id,fingerprint,jsonb_build_object('id',result_id));
end;
$$;
revoke all on function public.submit_outsourcing(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_outsourcing(uuid,uuid,jsonb) to service_role;
