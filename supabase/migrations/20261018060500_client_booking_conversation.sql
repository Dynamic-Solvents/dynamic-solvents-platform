-- Explicit company conversation: status remains compatible with existing booking acceptance.
alter table public.client_requests add column information_requested boolean not null default false;
create table private.client_booking_messages (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 booking_id uuid not null, author_user_id uuid not null references auth.users(id),
 author_kind text not null check(author_kind in ('operations','client')),
 body text not null check(length(trim(body)) between 3 and 2000),
 created_at timestamptz not null default now(),
 foreign key(organization_id,booking_id) references public.client_requests(operator_organization_id,id)
);
alter table private.client_booking_messages enable row level security;
revoke all on private.client_booking_messages from public,anon,authenticated;
grant all on private.client_booking_messages to service_role;
create index client_booking_messages_history on private.client_booking_messages(organization_id,booking_id,created_at desc,id desc);
-- Keep the current receipt vocabulary, including names introduced by parallel migrations.
do $$declare definition text;begin
 select pg_get_constraintdef(oid) into definition from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute 'alter table private.submission_receipts add constraint submission_receipts_operation_check check (('||substring(definition from 8 for length(definition)-8)||') or operation in (''client.booking.message'',''client.progress.publish''))';
end $$;
create function public.client_booking_conversation(p_user uuid,p_org uuid,p_client uuid,p_booking uuid,p_staff uuid default null,p_before timestamptz default null,p_before_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.client_requests; a public.organization_memberships; result jsonb;
begin
 if p_staff is not null then
  a:=private.phase6_staff(p_staff);
  if a.user_id<>p_user or a.organization_id<>p_org or a.role::text not in ('administrator','coordinator') then raise exception 'Booking review access required' using errcode='42501';end if;
 else
  if not exists(select 1 from auth.users u where u.id=p_user and private.client_email_authorized(p_user,p_org,p_client,lower(u.email))) then raise exception 'Client access required' using errcode='42501';end if;
 end if;
 select * into r from public.client_requests where id=p_booking and operator_organization_id=p_org and (p_staff is not null or client_organization_id=p_client);
 if not found then raise exception 'Booking unavailable' using errcode='P0002';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'author',m.author_kind,'body',m.body,'createdAt',m.created_at) order by m.created_at,m.id),'[]'::jsonb) into result
 from (select * from private.client_booking_messages where organization_id=p_org and booking_id=r.id and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 50) m;
 return jsonb_build_object('id',r.id,'version',r.version,'status',r.status,'informationRequested',r.information_requested,'messages',result,
 'hasOlder',(select count(*)>50 from private.client_booking_messages m where m.organization_id=p_org and m.booking_id=r.id and (p_before is null or (m.created_at,m.id)<(p_before,p_before_id))));
end $$;
create function public.submit_client_booking_message(p_user uuid,p_org uuid,p_client uuid,p_staff uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.client_requests; a public.organization_memberships; fingerprint text; replay jsonb; message_id uuid; kind text;
begin
 if p_staff is not null then
  a:=private.phase6_staff(p_staff);if a.user_id<>p_user or a.organization_id<>p_org or a.role::text not in ('administrator','coordinator') then raise exception 'Booking review access required' using errcode='42501';end if;
  kind:='operations';
 else
  if not exists(select 1 from auth.users u where u.id=p_user and private.client_email_authorized(p_user,p_org,p_client,lower(u.email))) then raise exception 'Client access required' using errcode='42501';end if;
  kind:='client';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('booking-message:'||p_org::text||':'||p_user::text||':'||p_submission_id::text,0));
 fingerprint:=private.submission_fingerprint(jsonb_build_object('input',p_input,'client',p_client,'kind',kind));
 replay:=private.replay_submission(p_org,p_user,'client.booking.message',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 select * into r from public.client_requests where id=(p_input->>'id')::uuid and operator_organization_id=p_org and (p_staff is not null or client_organization_id=p_client) for update;
 if not found then raise exception 'Booking unavailable' using errcode='P0002';end if;
 if r.status not in ('submitted','under_review') or r.version is distinct from (p_input->>'expectedVersion')::integer then raise exception 'Booking changed; refresh before replying' using errcode='40001';end if;
 if length(trim(coalesce(p_input->>'body',''))) not between 3 and 2000 then raise exception 'Include a message of 3 to 2000 characters' using errcode='22023';end if;
 if kind='client' and not r.information_requested then raise exception 'No outstanding information request' using errcode='40001';end if;
 insert into private.client_booking_messages(organization_id,booking_id,author_user_id,author_kind,body) values(p_org,r.id,p_user,kind,trim(p_input->>'body')) returning id into message_id;
 update public.client_requests set information_requested=(kind='operations'),status='under_review',version=r.version+1,
 client_message=case when kind='operations' then left(trim(p_input->>'body'),1000) else client_message end,updated_at=now() where id=r.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata) values(p_org,p_user,p_staff,'client.booking_'||case when kind='operations' then 'information_requested' else 'information_received' end,'client_request',r.id,jsonb_build_object('messageId',message_id,'previousVersion',r.version));
 if kind='operations' then perform private.queue_client_workspace_email(p_org,r.client_organization_id,'client_booking',r.id,'client-booking:'||r.id::text||':'||(r.version+1)::text);
 else
 insert into private.workspace_email_delivery(organization_id,recipient_user,recipient_email,workspace,member_id,recipient_role,kind,event_key)
 select p_org,m.user_id,lower(u.email),'staff',m.id,m.role::text,'staff_event','booking-message:'||message_id::text from public.organization_memberships m join auth.users u on u.id=m.user_id where m.organization_id=p_org and m.is_active and m.role::text in ('administrator','coordinator') and u.email_confirmed_at is not null on conflict(recipient_user,event_key) do nothing;
 end if;
 return private.complete_submission(p_org,p_user,'client.booking.message',p_submission_id,fingerprint,jsonb_build_object('id',message_id));
end $$;
create function private.guard_booking_information() returns trigger language plpgsql set search_path='' as $$begin
 if new.status='accepted' and old.information_requested then raise exception 'Client information is still outstanding' using errcode='40001';end if;
 if new.status in ('accepted','declined') then new.information_requested:=false;end if;return new;end $$;
create trigger guard_booking_information before update on public.client_requests for each row execute function private.guard_booking_information();
revoke all on function private.guard_booking_information() from public,anon,authenticated;
revoke all on function public.client_booking_conversation(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid),public.submit_client_booking_message(uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.client_booking_conversation(uuid,uuid,uuid,uuid,uuid,timestamptz,uuid),public.submit_client_booking_message(uuid,uuid,uuid,uuid,uuid,jsonb) to service_role;
