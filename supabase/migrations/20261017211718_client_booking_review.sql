alter table public.client_requests add column version integer not null default 1 check(version>0),add column client_message text check(length(client_message)<=1000);
create function private.client_request_version() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status is distinct from old.status then
  if old.status in ('accepted','declined') then raise exception 'Final booking outcome cannot be overwritten' using errcode='40001'; end if;
  new.version:=old.version+1;
 end if;
 return new;
end $$;
create trigger client_request_version before update on public.client_requests for each row execute function private.client_request_version();
revoke all on function private.client_request_version() from public,anon,authenticated;
alter table private.submission_receipts drop constraint submission_receipts_operation_check;
alter table private.submission_receipts add constraint submission_receipts_operation_check check(operation in
 ('operations.job.create','operations.charge.record','client.request.create','client.publication','client.invitation','outsourcing','outsourcing.offer','operations.classify','client.booking.review'));
create function public.review_client_booking(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;r public.client_requests; fingerprint text;replay jsonb;
begin
 a:=private.phase6_staff(p_actor);if a.role::text not in ('administrator','coordinator') then raise exception 'Booking review access required' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('booking-review:'||a.organization_id::text||':'||a.user_id::text||':'||p_submission_id::text,0));
 fingerprint:=private.submission_fingerprint(p_input);
 replay:=private.replay_submission(a.organization_id,a.user_id,'client.booking.review',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 select * into r from public.client_requests where id=(p_input->>'id')::uuid and operator_organization_id=a.organization_id for update;
 if not found then raise exception 'Booking unavailable' using errcode='P0002';end if;
 if r.version is distinct from (p_input->>'expectedVersion')::integer or r.status not in ('submitted','under_review') then raise exception 'Booking changed; refresh and review' using errcode='40001';end if;
 if coalesce(p_input->>'action','') not in ('under_review','declined') or length(coalesce(p_input->>'clientMessage',''))>1000
  or (p_input->>'action'='declined' and length(trim(coalesce(p_input->>'clientMessage','')))<3) then raise exception 'Valid outcome and client message required' using errcode='22023';end if;
 if p_input->>'action'=r.status then raise exception 'Booking is already under review' using errcode='40001';end if;
 update public.client_requests set status=p_input->>'action',client_message=nullif(trim(p_input->>'clientMessage'),''),updated_at=now() where id=r.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata) values(a.organization_id,a.user_id,a.id,'client.booking_'||(p_input->>'action'),'client_request',r.id,jsonb_build_object('previousVersion',r.version,'clientMessage',p_input->>'clientMessage'));
 return private.complete_submission(a.organization_id,a.user_id,'client.booking.review',p_submission_id,fingerprint,jsonb_build_object('id',r.id));
end $$;
revoke all on function public.review_client_booking(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.review_client_booking(uuid,uuid,jsonb) to service_role;
