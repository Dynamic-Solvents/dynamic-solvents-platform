-- Preserve the scanner contract while casting CASE expressions to the actual enum columns.
create or replace function public.record_operations_document_scan(p_document uuid,p_sha text,p_clean boolean,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
declare d public.source_documents;
begin
 select * into d from public.source_documents where id=p_document and sha256_hex=p_sha and source='upload' for update;
 if not found or d.scan_status<>'quarantined' then raise exception 'Scan target changed' using errcode='40001'; end if;
 update public.source_documents set scan_status=(case when p_clean then 'clean' else 'rejected' end)::public.document_scan_status,
   scanned_at=now(),status=(case when p_clean then 'needs_review' else 'rejected' end)::public.document_status,
   rejection_reason=case when p_clean then null else 'Security scan rejected this file' end where id=d.id;
 insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata)
 values(d.organization_id,'operations_document.scanned','source_document',d.id,jsonb_build_object('clean',p_clean,'reference',p_reference));
end $$;

create table private.client_booking_attachments(
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, booking_id uuid not null,
 document_id uuid not null, uploaded_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 foreign key(organization_id,booking_id) references public.client_requests(operator_organization_id,id),
 foreign key(organization_id,document_id) references public.source_documents(organization_id,id),unique(booking_id,document_id)
);
alter table private.client_booking_attachments enable row level security;
revoke all on private.client_booking_attachments from public,anon,authenticated;
grant all on private.client_booking_attachments to service_role;
do $$declare definition text;begin
 select pg_get_constraintdef(oid) into definition from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute 'alter table private.submission_receipts add constraint submission_receipts_operation_check check (('||substring(definition from 8 for length(definition)-8)||') or operation=''client.booking.attachment'')';
end $$;
alter function public.client_booking_conversation(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid) rename to client_booking_conversation_base;
alter function public.client_booking_conversation_base(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid) set schema private;
revoke all on function private.client_booking_conversation_base(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
create function public.client_booking_conversation(p_user uuid,p_org uuid,p_client uuid,p_booking uuid,p_staff uuid default null,p_before timestamptz default null,p_before_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; attachments jsonb;
begin
 result:=private.client_booking_conversation_base(p_user,p_org,p_client,p_booking,p_staff,p_before,p_before_id);
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',d.original_filename,'status',d.status,'scanStatus',d.scan_status,'createdAt',a.created_at) order by a.created_at,a.id),'[]'::jsonb) into attachments from private.client_booking_attachments a join public.source_documents d on d.id=a.document_id and d.organization_id=a.organization_id where a.booking_id=p_booking and a.organization_id=p_org;
 return result||jsonb_build_object('attachments',attachments);
end $$;
create function public.attach_client_booking_document(p_user uuid,p_org uuid,p_client uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.client_requests; fingerprint text;replay jsonb;doc_id uuid;attachment_id uuid;sha text:=p_input->>'sha';
begin
 if not exists(select 1 from auth.users u where u.id=p_user and private.client_email_authorized(p_user,p_org,p_client,lower(u.email))) then raise exception 'Client access required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('booking-attachment:'||p_org::text||':'||p_user::text||':'||p_submission_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);replay:=private.replay_submission(p_org,p_user,'client.booking.attachment',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 select * into r from public.client_requests where id=(p_input->>'id')::uuid and operator_organization_id=p_org and client_organization_id=p_client for update;
 if not found then raise exception 'Booking unavailable' using errcode='P0002';end if;
 if r.status not in ('submitted','under_review') or not r.information_requested then raise exception 'Open information request required' using errcode='40001';end if;
 if coalesce(sha,'') !~ '^[a-f0-9]{64}$' or length(trim(coalesce(p_input->>'name',''))) not between 1 and 160 or (p_input->>'size')::bigint not between 8 and 5242880 or coalesce(p_input->>'mime','') not in ('application/pdf','image/jpeg','image/png') then raise exception 'Valid bounded document required' using errcode='22023';end if;
 select id into doc_id from public.source_documents where organization_id=p_org and idempotency_key='operations:booking:'||r.id::text||':'||sha;
 if doc_id is not null then
  select id into attachment_id from private.client_booking_attachments where organization_id=p_org and booking_id=r.id and client_booking_attachments.document_id=doc_id;
  if attachment_id is not null then return private.complete_submission(p_org,p_user,'client.booking.attachment',p_submission_id,fingerprint,jsonb_build_object('id',attachment_id));end if;
 end if;
 if r.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Booking changed; refresh before attaching' using errcode='40001';end if;
 if (select count(*) from private.client_booking_attachments where organization_id=p_org and booking_id=r.id)>=20 then raise exception 'Booking attachment limit reached; contact operations' using errcode='22023';end if;
 if doc_id is null then
 insert into public.source_documents(organization_id,source,status,scan_status,idempotency_key,storage_bucket,storage_path,original_filename,mime_type,size_bytes,sha256_hex)
 values(p_org,'upload','received','quarantined','operations:booking:'||r.id::text||':'||sha,'shipment-documents',p_org::text||'/bookings/'||r.id::text||'/'||sha,trim(p_input->>'name'),p_input->>'mime',(p_input->>'size')::bigint,sha) returning id into doc_id;
 end if;
 insert into private.client_booking_attachments(organization_id,booking_id,document_id,uploaded_by) values(p_org,r.id,doc_id,p_user) returning id into attachment_id;
 update public.client_requests set version=r.version+1,updated_at=now() where id=r.id;
 insert into public.audit_events(organization_id,actor_user_id,event_type,entity_type,entity_id,metadata) values(p_org,p_user,'client.booking_attachment_received','client_request',r.id,jsonb_build_object('attachmentId',attachment_id,'documentId',doc_id));
 return private.complete_submission(p_org,p_user,'client.booking.attachment',p_submission_id,fingerprint,jsonb_build_object('id',attachment_id));
end $$;
-- Authorization is repeated on download and verification; metadata visibility never grants file access.
create function public.client_booking_attachment_file(p_user uuid,p_org uuid,p_client uuid,p_staff uuid,p_attachment uuid,p_verify boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare attachment private.client_booking_attachments;r public.client_requests;d public.source_documents;a public.organization_memberships;
begin
 select * into attachment from private.client_booking_attachments where id=p_attachment and organization_id=p_org;
 if not found then raise exception 'Attachment unavailable' using errcode='P0002';end if;
 perform public.client_booking_conversation(p_user,p_org,p_client,attachment.booking_id,p_staff);
 select * into d from public.source_documents where id=attachment.document_id and organization_id=p_org;
 if p_verify then
  if p_staff is null then raise exception 'Staff review required' using errcode='42501';end if;
  perform public.verify_operations_document(p_staff,d.id);
  return jsonb_build_object('id',attachment.id);
 end if;
 if d.scan_status<>'clean' or (d.status<>'verified' and not(p_staff is not null and d.status='needs_review')) then raise exception 'Clean verified file required' using errcode='42501';end if;
 return jsonb_build_object('bucket',d.storage_bucket,'path',d.storage_path,'name',d.original_filename);
end $$;
revoke all on function public.client_booking_conversation(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid),public.attach_client_booking_document(uuid,uuid,uuid,uuid,jsonb),public.client_booking_attachment_file(uuid,uuid,uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.client_booking_conversation(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid),public.attach_client_booking_document(uuid,uuid,uuid,uuid,jsonb),public.client_booking_attachment_file(uuid,uuid,uuid,uuid,uuid,boolean) to service_role;
