-- Source review and document acceptance keep the existing business guards inside an atomic receipt.
do $$ declare expression text;begin
 select pg_get_expr(conbin,conrelid) into expression from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation in (%L,%L))',expression,'operations.source.review','operations.document');
end $$;
create function public.submit_source_review(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;fingerprint text;replay jsonb;result_id uuid;action text:=p_input->>'action';
begin
 a:=private.phase6_staff(p_actor);fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'operations.source.review',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 if action='add_ref' then result_id:=public.add_operations_source_ref(a.id,(p_input->>'jobId')::uuid,p_input->>'container',p_input->>'terminal',p_input->>'booking',p_input->>'visit');
 elsif action='review' then
  perform public.review_source_report_row(a.id,(p_input->>'rowId')::uuid,(p_input->>'jobId')::uuid,p_input->>'decision',p_input->>'note',(p_input->>'supersedesRowId')::uuid);result_id:=(p_input->>'rowId')::uuid;
 elsif action='verify_fact' then result_id:=public.record_source_verified_fact(a.id,(p_input->>'reportId')::uuid,(p_input->>'rowId')::uuid,(p_input->>'movementId')::uuid,p_input->>'code',p_input->>'evidence',p_input->>'container',p_input->>'terminal',p_input->>'booking',p_input->>'visit',(p_input->>'deadlineDate')::date,(p_input->>'deadlineTime')::time,p_input->>'timezone',p_input->>'timeRule');
 elsif action='revoke_fact' then perform public.revoke_source_verified_fact(a.id,(p_input->>'factId')::uuid,p_input->>'reason');result_id:=(p_input->>'factId')::uuid;
 else raise exception 'Unsupported source review' using errcode='22023';end if;
 return private.complete_submission(a.organization_id,a.user_id,'operations.source.review',p_submission_id,fingerprint,jsonb_build_object('id',result_id,'ok',true));
end $$;
create function public.submit_operations_document(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;fingerprint text;replay jsonb;d public.source_documents;job uuid;sha text;path text;
begin
 a:=private.phase6_staff(p_actor);fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'operations.document',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 if p_input->>'action'='verify' then
  perform public.verify_operations_document(a.id,(p_input->>'documentId')::uuid);
  select * into d from public.source_documents where id=(p_input->>'documentId')::uuid and organization_id=a.organization_id;
 elsif p_input->>'action'='upload' then
  job:=(p_input->>'jobId')::uuid;sha:=p_input->>'sha';path:=a.organization_id||'/operations/'||sha;
  if sha!~'^[a-f0-9]{64}$' or (p_input->>'size')::integer not between 8 and 5242880 or p_input->>'mime' not in ('application/pdf','image/jpeg','image/png') or length(p_input->>'name') not between 1 and 160 or not exists(select 1 from public.operations_jobs where id=job and organization_id=a.organization_id) then raise exception 'Invalid upload identity' using errcode='22023';end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(a.organization_id||':document:'||sha,0));
  select * into d from public.source_documents where organization_id=a.organization_id and storage_bucket='shipment-documents' and storage_path=path for update;
  if found then
   if d.sha256_hex<>sha or d.mime_type<>p_input->>'mime' or d.size_bytes<>(p_input->>'size')::integer then raise exception 'Stored source fingerprint mismatch' using errcode='23514';end if;
  else
   insert into public.source_documents(organization_id,source,status,scan_status,idempotency_key,storage_bucket,storage_path,original_filename,mime_type,size_bytes,sha256_hex)
   values(a.organization_id,'upload','received','quarantined','operations:'||sha,'shipment-documents',path,p_input->>'name',p_input->>'mime',(p_input->>'size')::integer,sha) returning * into d;
  end if;
  if not exists(select 1 from public.operations_job_documents where organization_id=a.organization_id and job_id=job and document_id=d.id) then perform public.link_operations_document(a.id,job,d.id);end if;
 else raise exception 'Unsupported document command' using errcode='22023';end if;
 return private.complete_submission(a.organization_id,a.user_id,'operations.document',p_submission_id,fingerprint,jsonb_build_object('id',d.id,'document',jsonb_build_object('id',d.id,'status',d.status)));
end $$;
revoke all on function public.submit_source_review(uuid,uuid,jsonb),public.submit_operations_document(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_source_review(uuid,uuid,jsonb),public.submit_operations_document(uuid,uuid,jsonb) to service_role;
