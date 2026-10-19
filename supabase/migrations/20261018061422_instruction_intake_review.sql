-- Scanned, source-backed drafts precede operational jobs. Commercial documents remain private.
do $$ declare existing_check text; begin
 select pg_get_expr(conbin,conrelid) into existing_check from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation = %L)',existing_check,'operations.instruction.review');
end $$;
create table public.operations_instruction_drafts (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),source_document_id uuid not null,
 status text not null default 'awaiting_scan' check(status in ('awaiting_scan','review','accepted','rejected','revision_review','revision_reviewed')),
 version integer not null default 1,source_reference text,revision integer not null default 1,supersedes_id uuid,
 parser_version text,extracted_fields jsonb not null default '{}'::jsonb,issues jsonb not null default '[]'::jsonb,
 reviewed_input jsonb,linked_job_id uuid,created_by uuid not null,reviewed_by uuid,review_note text,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),reviewed_at timestamptz,
 unique(organization_id,id),unique(source_document_id),
 foreign key(organization_id,source_document_id) references public.source_documents(organization_id,id),
 foreign key(organization_id,supersedes_id) references public.operations_instruction_drafts(organization_id,id),
 foreign key(organization_id,linked_job_id) references public.operations_jobs(organization_id,id),
 foreign key(organization_id,created_by) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,reviewed_by) references public.organization_memberships(organization_id,id),
 check(version>0 and revision>0),check(jsonb_typeof(extracted_fields)='object' and jsonb_typeof(issues)='array')
);
create index instruction_review_queue on public.operations_instruction_drafts(organization_id,status,created_at desc);
create unique index instruction_revision on public.operations_instruction_drafts(organization_id,source_reference,revision) where source_reference is not null;
alter table public.operations_instruction_drafts enable row level security;
revoke all on public.operations_instruction_drafts from public,anon,authenticated;
grant all on public.operations_instruction_drafts to service_role;
create trigger instruction_draft_updated before update on public.operations_instruction_drafts for each row execute function private.touch_updated_at();
create function public.queue_instruction_draft(p_actor uuid,p_document uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;d public.source_documents;draft public.operations_instruction_drafts;existing_job uuid;
begin
 a:=private.phase6_staff(p_actor);if a.role::text not in ('administrator','coordinator') then raise exception 'Operations preparation access required' using errcode='42501';end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 select * into d from public.source_documents where id=p_document and organization_id=a.organization_id and source='upload' for share;
 if not found then raise exception 'Instruction source unavailable' using errcode='P0002';end if;
 select * into draft from public.operations_instruction_drafts where source_document_id=d.id;
 if found then return jsonb_build_object('id',draft.id,'replayed',true);end if;
 select job_id into existing_job from public.operations_job_documents where document_id=d.id and organization_id=a.organization_id order by linked_at limit 1;
 insert into public.operations_instruction_drafts(organization_id,source_document_id,created_by,linked_job_id) values(a.organization_id,d.id,a.id,existing_job) returning * into draft;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state) values(a.organization_id,a.user_id,a.id,'instruction.queued','instruction_draft',draft.id,jsonb_build_object('documentId',d.id));
 return jsonb_build_object('id',draft.id,'replayed',false);
end $$;
create function public.stage_instruction_draft(p_draft uuid,p_sha text,p_extraction jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare draft public.operations_instruction_drafts;d public.source_documents;previous public.operations_instruction_drafts;source_ref text;
begin
 select * into draft from public.operations_instruction_drafts where id=p_draft;
 if not found then raise exception 'Instruction unavailable' using errcode='P0002';end if;
 perform 1 from public.organizations where id=draft.organization_id for update;
 select * into draft from public.operations_instruction_drafts where id=p_draft for update;
 select * into d from public.source_documents where id=draft.source_document_id and organization_id=draft.organization_id and sha256_hex=p_sha and scan_status='clean' for share;
 if not found then raise exception 'Clean fingerprint-matched source required' using errcode='23514';end if;
 if draft.status<>'awaiting_scan' then return draft.id;end if;
 if jsonb_typeof(p_extraction->'fields') is distinct from 'object' or jsonb_typeof(p_extraction->'issues') is distinct from 'array' or length(coalesce(p_extraction->>'parserVersion','')) not between 1 and 80 or octet_length(p_extraction::text)>65536 then raise exception 'Invalid bounded extraction' using errcode='22023';end if;
 source_ref:=nullif(trim(p_extraction->>'sourceReference'),'');
 if length(source_ref)>120 then raise exception 'Invalid source reference' using errcode='22023';end if;
 if source_ref is not null then select * into previous from public.operations_instruction_drafts where organization_id=draft.organization_id and source_reference=source_ref and id<>draft.id order by revision desc limit 1;end if;
 update public.operations_instruction_drafts set source_reference=source_ref,revision=coalesce(previous.revision,0)+1,supersedes_id=previous.id,linked_job_id=coalesce(draft.linked_job_id,previous.linked_job_id),parser_version=p_extraction->>'parserVersion',extracted_fields=p_extraction->'fields',issues=p_extraction->'issues',status=case when coalesce(draft.linked_job_id,previous.linked_job_id) is not null then 'revision_review' else 'review' end,version=version+1 where id=draft.id;
 return draft.id;
end $$;
create function public.review_instruction_draft(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;draft public.operations_instruction_drafts;d public.source_documents;created_job jsonb;fingerprint text;replay jsonb;action text:=p_input->>'action';
begin
 a:=private.phase6_staff(p_actor);if a.role::text not in ('administrator','coordinator') then raise exception 'Operations preparation access required' using errcode='42501';end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 fingerprint:=private.submission_fingerprint(p_input);replay:=private.replay_submission(a.organization_id,a.user_id,'operations.instruction.review',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 select * into draft from public.operations_instruction_drafts where id=(p_input->>'draftId')::uuid and organization_id=a.organization_id for update;
 if not found then raise exception 'Instruction unavailable' using errcode='P0002';end if;
 if draft.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Instruction changed' using errcode='40001';end if;
 if draft.status not in ('review','revision_review') or length(trim(coalesce(p_input->>'reason',''))) not between 3 and 1000 then raise exception 'Reviewable draft and reason required' using errcode='23514';end if;
 select * into d from public.source_documents where id=draft.source_document_id and organization_id=a.organization_id and scan_status='clean' and status<>'rejected' for update;
 if not found then raise exception 'Clean current source required' using errcode='23514';end if;
 if action='accept' then
  if draft.linked_job_id is not null or exists(select 1 from public.operations_instruction_drafts prior where prior.organization_id=a.organization_id and prior.source_reference=draft.source_reference and prior.linked_job_id is not null) or exists(select 1 from public.operations_job_documents where document_id=d.id and organization_id=a.organization_id) then raise exception 'Instruction already belongs to an existing shipment; review its amendment instead of creating another job' using errcode='23514';end if;
  if p_input->>'reviewConfirmed' is distinct from 'true' then raise exception 'Explicit source, duplicate and ambiguity review required' using errcode='22023';end if;
  created_job:=public.create_operations_job(a.id,p_input->'jobInput');
  perform public.verify_operations_document(a.id,d.id);
  perform public.link_operations_document(a.id,(created_job->>'id')::uuid,d.id);
  update public.operations_instruction_drafts set linked_job_id=(created_job->>'id')::uuid,status='accepted',reviewed_input=p_input->'jobInput' where id=draft.id;
 elsif action='revision_reviewed' and draft.status='revision_review' then
  update public.operations_instruction_drafts set status='revision_reviewed' where id=draft.id;
  perform public.verify_operations_document(a.id,d.id);
  perform public.link_operations_document(a.id,draft.linked_job_id,d.id);
 elsif action='reject' then update public.operations_instruction_drafts set status='rejected' where id=draft.id;
 else raise exception 'Unsupported review action' using errcode='22023';end if;
 update public.operations_instruction_drafts set reviewed_by=a.id,reviewed_at=now(),review_note=p_input->>'reason',version=version+1 where id=draft.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata) values(a.organization_id,a.user_id,a.id,'instruction.'||action,'instruction_draft',draft.id,jsonb_build_object('reason',p_input->>'reason','sourceDocumentId',d.id,'jobId',coalesce(created_job->>'id',draft.linked_job_id::text)));
 return private.complete_submission(a.organization_id,a.user_id,'operations.instruction.review',p_submission_id,fingerprint,jsonb_build_object('id',draft.id,'jobId',coalesce(created_job->>'id',draft.linked_job_id::text)));
end $$;
revoke all on function public.queue_instruction_draft(uuid,uuid),public.stage_instruction_draft(uuid,text,jsonb),public.review_instruction_draft(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.queue_instruction_draft(uuid,uuid),public.stage_instruction_draft(uuid,text,jsonb),public.review_instruction_draft(uuid,uuid,jsonb) to service_role;
