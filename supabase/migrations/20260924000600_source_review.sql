-- Source evidence is immutable; operational acceptance can be revoked.
create table public.source_verified_facts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 report_id uuid not null, row_id uuid, movement_id uuid not null,
 code text not null check (code in ('carrier_release','terminal_available','deadline')),
 evidence_text text not null check (length(trim(evidence_text)) between 10 and 500),
 container_number text not null, terminal_code text not null,
 booking_reference text, visit_reference text,
 deadline_date date, deadline_time time without time zone, deadline_timezone text, deadline_time_rule text,
 verified_by uuid not null, verified_at timestamptz not null default now(), revoked_at timestamptz,
 unique(organization_id,id),
 foreign key(organization_id,report_id) references public.source_report_imports(organization_id,id),
 foreign key(organization_id,row_id) references public.source_report_rows(organization_id,id),
 foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),
 foreign key(organization_id,verified_by) references public.organization_memberships(organization_id,id),
 check (code='deadline' or (deadline_date is null and deadline_time is null and deadline_timezone is null and deadline_time_rule is null)),
 check (code<>'deadline' or (deadline_date is not null and deadline_timezone is not null and deadline_time_rule is not null)),
 check (code<>'deadline' or (deadline_time is null and deadline_time_rule='date_only')
   or (deadline_time is not null and deadline_time_rule in ('source_printed','operator_confirmed'))),
 check (booking_reference is not null or visit_reference is not null)
);
create index source_verified_facts_movement_idx on public.source_verified_facts(organization_id,movement_id) where revoked_at is null;
alter table public.source_verified_facts enable row level security;
revoke all on public.source_verified_facts from public,anon,authenticated;
grant all on public.source_verified_facts to service_role;
alter table public.operations_readiness_facts add column source_fact_id uuid;
alter table public.operations_readiness_facts add constraint operations_readiness_source_fact_fk
 foreign key(organization_id,source_fact_id) references public.source_verified_facts(organization_id,id);
alter table public.operations_readiness_facts drop constraint operations_readiness_facts_check;
alter table public.operations_readiness_facts add constraint operations_readiness_evidence_check
 check(code='cargo_checked' or source_document_id is not null or source_fact_id is not null);

create or replace function public.review_source_report_row(p_actor uuid,p_row uuid,p_job uuid,p_decision text,p_note text,p_supersedes uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; row_data public.source_report_rows; report_data public.source_report_imports; prior public.source_report_rows;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller');
 if not found then raise exception 'Controller or manager required' using errcode='42501'; end if;
 select * into row_data from public.source_report_rows where id=p_row and organization_id=a.organization_id for update;
 if not found or row_data.review_status not in ('pending','conflict') then raise exception 'Row unavailable' using errcode='P0002'; end if;
 select * into report_data from public.source_report_imports where id=row_data.report_id and organization_id=a.organization_id;
 if report_data.status<>'review' or report_data.scan_status<>'clean' then raise exception 'Report incomplete or unscanned' using errcode='23514'; end if;
 if p_decision='matched' then
   if p_job is null or not exists(select 1 from public.operations_source_refs ref where ref.organization_id=a.organization_id and ref.job_id=p_job and ref.active
     and ref.container_number=row_data.container_number and ref.terminal_code=row_data.terminal_code
     and ((row_data.booking_reference is not null and ref.booking_reference=row_data.booking_reference)
       or (row_data.visit_reference is not null and ref.visit_reference=row_data.visit_reference)))
   then raise exception 'Job context does not match' using errcode='23514'; end if;
   select old.* into prior from public.source_report_rows old join public.source_report_imports older on older.id=old.report_id and older.organization_id=old.organization_id
    where old.organization_id=a.organization_id and old.id<>row_data.id and old.job_id=p_job and old.container_number=row_data.container_number
      and old.terminal_code=row_data.terminal_code and old.review_status='matched'
      and not exists(select 1 from public.source_report_rows newer where newer.organization_id=old.organization_id and newer.supersedes_row_id=old.id and newer.review_status='matched')
    order by older.reported_at desc nulls last,old.reviewed_at desc limit 1;
   if found then
     if p_supersedes is distinct from prior.id or length(trim(coalesce(p_note,'')))<10 then raise exception 'Explicit correction reference and reason required' using errcode='23514'; end if;
     if a.role::text not in ('administrator','director_manager','portal_admin') then raise exception 'Manager correction required' using errcode='42501'; end if;
     if report_data.reported_at is not null and (select reported_at from public.source_report_imports where id=prior.report_id)>report_data.reported_at then raise exception 'Newer verified observation exists' using errcode='23514'; end if;
   elsif p_supersedes is not null then raise exception 'Correction target unavailable' using errcode='23514'; end if;
 elsif p_decision not in ('rejected','duplicate') or length(trim(coalesce(p_note,'')))<3 then raise exception 'Review reason required' using errcode='23514'; end if;
 update public.source_report_rows set review_status=p_decision,job_id=case when p_decision='matched' then p_job else null end,
  supersedes_row_id=case when p_decision='matched' then p_supersedes else null end,reviewed_by=a.id,reviewed_at=now(),review_note=trim(p_note) where id=p_row;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,a.user_id,a.id,case when p_supersedes is null then 'source_row.reviewed' else 'source_row.corrected' end,'source_report_row',p_row,to_jsonb(row_data),
 jsonb_build_object('decision',p_decision,'job_id',p_job,'supersedes',p_supersedes,'reason',trim(p_note)));
end $$;

create function public.record_source_verified_fact(p_actor uuid,p_report uuid,p_row uuid,p_movement uuid,p_code text,
 p_evidence text,p_container text,p_terminal text,p_booking text,p_visit text,p_deadline_date date default null,
 p_deadline_time time default null,p_timezone text default null,p_time_rule text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; r public.source_report_imports; sr public.source_report_rows;
 m public.operations_movements; f_id uuid; normalized_container text:=upper(trim(coalesce(p_container,'')));
 normalized_terminal text:=upper(trim(coalesce(p_terminal,'')));
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller');
 if not found then raise exception 'Controller or manager required' using errcode='42501'; end if;
 select * into r from public.source_report_imports where id=p_report and organization_id=a.organization_id for update;
 select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id for update;
 if r.id is null or m.id is null or r.scan_status<>'clean' or r.status not in ('review','invalid') or m.status not in ('planned','ready')
 then raise exception 'Clean report and planned movement required' using errcode='23514'; end if;
 if p_code not in ('carrier_release','terminal_available','deadline') or length(trim(coalesce(p_evidence,''))) not between 10 and 500
 then raise exception 'Explicit source fact and evidence required' using errcode='23514'; end if;
 if p_row is not null then
   select * into sr from public.source_report_rows where id=p_row and report_id=r.id and organization_id=a.organization_id;
   if not found or sr.review_status<>'matched' or sr.job_id<>m.job_id
     or exists(select 1 from public.source_report_rows successor where successor.organization_id=a.organization_id and successor.supersedes_row_id=sr.id and successor.review_status='matched')
     or sr.container_number<>normalized_container or sr.terminal_code<>normalized_terminal
     or not ((p_booking is not null and sr.booking_reference=p_booking) or (p_visit is not null and sr.visit_reference=p_visit))
   then raise exception 'Current matched row required' using errcode='23514'; end if;
 else
   if r.status<>'invalid' then raise exception 'Manual entry requires unsupported or incomplete parsed report' using errcode='23514'; end if;
 end if;
 if normalized_container !~ '^[A-Z]{4}[0-9]{7}$' or length(normalized_terminal)<2
   or upper(coalesce(m.container_reference,''))<>normalized_container
   or not exists(select 1 from public.operations_source_refs ref where ref.organization_id=a.organization_id and ref.job_id=m.job_id and ref.active
      and ref.container_number=normalized_container and ref.terminal_code=normalized_terminal
      and ((p_booking is not null and ref.booking_reference=p_booking) or (p_visit is not null and ref.visit_reference=p_visit)))
 then raise exception 'Movement and source identity mismatch' using errcode='23514'; end if;
 if p_code='deadline' then
   if p_deadline_date is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone)
     or (p_deadline_time is null and p_time_rule<>'date_only')
     or (p_deadline_time is not null and p_time_rule not in ('source_printed','operator_confirmed'))
   then raise exception 'Deadline requires date, source timezone and time rule' using errcode='23514'; end if;
 elsif p_deadline_date is not null or p_deadline_time is not null or p_timezone is not null or p_time_rule is not null
 then raise exception 'Deadline metadata is only valid for a deadline' using errcode='23514'; end if;
 insert into public.source_verified_facts(organization_id,report_id,row_id,movement_id,code,evidence_text,container_number,terminal_code,
 booking_reference,visit_reference,deadline_date,deadline_time,deadline_timezone,deadline_time_rule,verified_by)
 values(a.organization_id,r.id,p_row,m.id,p_code,trim(p_evidence),normalized_container,normalized_terminal,
 nullif(trim(p_booking),''),nullif(trim(p_visit),''),p_deadline_date,p_deadline_time,nullif(trim(p_timezone),''),nullif(trim(p_time_rule),''),a.id) returning id into f_id;
 if p_code<>'deadline' then
   insert into public.operations_readiness_facts(organization_id,movement_id,code,source_fact_id,review_note,verified_by)
   values(a.organization_id,m.id,p_code,f_id,trim(p_evidence),a.id)
   on conflict(organization_id,movement_id,code) do update set source_document_id=null,source_fact_id=excluded.source_fact_id,
     review_note=excluded.review_note,verified_by=excluded.verified_by,verified_at=now(),revoked_at=null;
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'source_fact.verified','source_verified_fact',f_id,
 jsonb_build_object('report_id',r.id,'row_id',p_row,'movement_id',m.id,'code',p_code,'evidence',trim(p_evidence),
 'deadline_date',p_deadline_date,'deadline_time',p_deadline_time,'timezone',p_timezone,'time_rule',p_time_rule));
 return f_id;
end $$;

create function public.revoke_source_verified_fact(p_actor uuid,p_fact uuid,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; f public.source_verified_facts;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin');
 if not found then raise exception 'Manager required' using errcode='42501'; end if;
 select * into f from public.source_verified_facts where id=p_fact and organization_id=a.organization_id and revoked_at is null for update;
 if not found or length(trim(coalesce(p_reason,'')))<10 then raise exception 'Active fact and reason required' using errcode='23514'; end if;
 update public.source_verified_facts set revoked_at=now() where id=f.id;
 update public.operations_readiness_facts set revoked_at=now() where source_fact_id=f.id and organization_id=a.organization_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,a.user_id,a.id,'source_fact.revoked','source_verified_fact',f.id,to_jsonb(f),jsonb_build_object('reason',trim(p_reason)));
end $$;

create or replace function private.phase6_requirements_met(m public.operations_movements,j public.operations_jobs) returns boolean
language plpgsql security definer set search_path='' as $$
declare required_codes text[]:=array['cargo_checked']; required_code text;
  movement_direction text:=coalesce(m.direction,j.direction); movement_service text:=coalesce(m.service_type,j.service_type);
begin
 if movement_direction='import' and movement_service in ('containerised','reefer') then required_codes:=required_codes||array['carrier_release','customs_cleared','terminal_available'];
 elsif movement_direction='export' and movement_service in ('containerised','reefer') then required_codes:=required_codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance']; end if;
 if movement_service='reefer' or 'reefer'=any(m.handling_requirements) then required_codes:=required_codes||array['reefer_setpoint']; end if;
 if 'dangerous_goods'=any(m.handling_requirements) then required_codes:=required_codes||array['dangerous_goods_docs']; end if;
 if 'bonded'=any(m.handling_requirements) then required_codes:=required_codes||array['bonded_docs']; end if;
 foreach required_code in array required_codes loop
   if not exists(select 1 from public.operations_readiness_facts f where f.organization_id=m.organization_id and f.movement_id=m.id and f.code=required_code and f.revoked_at is null
     and (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l on l.organization_id=d.organization_id and l.document_id=d.id
       where d.id=f.source_document_id and d.organization_id=m.organization_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean'))
     and (f.source_fact_id is null or exists(select 1 from public.source_verified_facts sf join public.source_report_imports r on r.id=sf.report_id and r.organization_id=sf.organization_id
       where sf.id=f.source_fact_id and sf.organization_id=m.organization_id and sf.movement_id=m.id and sf.code=f.code and sf.revoked_at is null
       and r.scan_status='clean' and r.status in ('review','invalid') and
       (sf.row_id is null and r.status='invalid' or exists(select 1 from public.source_report_rows sr where sr.id=sf.row_id and sr.organization_id=m.organization_id
          and sr.report_id=r.id and sr.job_id=j.id and sr.review_status='matched'
          and not exists(select 1 from public.source_report_rows newer where newer.organization_id=m.organization_id and newer.supersedes_row_id=sr.id and newer.review_status='matched')))))
   ) then return false; end if;
 end loop;
 return true;
end $$;

revoke all on function public.record_source_verified_fact(uuid,uuid,uuid,uuid,text,text,text,text,text,text,date,time,text,text),
 public.revoke_source_verified_fact(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.record_source_verified_fact(uuid,uuid,uuid,uuid,text,text,text,text,text,text,date,time,text,text),
 public.revoke_source_verified_fact(uuid,uuid,text) to service_role;
