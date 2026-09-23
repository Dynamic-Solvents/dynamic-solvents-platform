-- Phase 3 careers. Public reads use only the projection; all writes are service-role RPCs.
create table public.career_vacancies (
 id uuid primary key default gen_random_uuid(), title text not null check(length(trim(title)) between 3 and 160),
 location text not null check(length(trim(location)) between 2 and 160), employment_type text not null check(length(trim(employment_type)) between 2 and 80),
 description text not null check(length(trim(description)) between 20 and 10000), requirements text not null check(length(trim(requirements)) between 5 and 6000),
 closing_date date, status text not null default 'draft' check(status in ('draft','published','closed','archived')),
 version integer not null default 1 check(version > 0), published_at timestamptz, updated_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table public.career_applications (
 id uuid primary key default gen_random_uuid(), vacancy_id uuid not null references public.career_vacancies(id),
 name text not null check(length(trim(name)) between 2 and 120), email text not null check(length(email) between 3 and 254),
 phone text not null check(length(phone) between 5 and 40), cover_note text, cv_path text not null unique,
 cv_sha256 text not null check(cv_sha256 ~ '^[a-f0-9]{64}$'), scan_status text not null default 'quarantined' check(scan_status in ('quarantined','clean','rejected')),
 scan_reference text, scanned_at timestamptz, stage text not null default 'received' check(stage in ('received','reviewing','shortlisted','declined','hired')),
 submitted_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.career_email_outbox (
 id uuid primary key default gen_random_uuid(), application_id uuid not null unique references public.career_applications(id),
 template text not null default 'application-received' check(template = 'application-received'),
 status text not null default 'pending' check(status in ('pending','processing','sent','failed','dead_letter')),
 attempts integer not null default 0, available_at timestamptz not null default now(), lease_until timestamptz, lease_token uuid,
 last_error text, created_at timestamptz not null default now(), sent_at timestamptz
);
create table public.career_audit (
 id bigint generated always as identity primary key, vacancy_id uuid references public.career_vacancies(id),
 application_id uuid references public.career_applications(id), actor_user_id uuid,
 action text not null, created_at timestamptz not null default now()
);
alter table public.career_vacancies enable row level security;
alter table public.career_applications enable row level security;
alter table public.career_email_outbox enable row level security;
alter table public.career_audit enable row level security;
revoke all on public.career_vacancies,public.career_applications,public.career_email_outbox,public.career_audit from public,anon,authenticated;
grant all on public.career_vacancies,public.career_applications,public.career_email_outbox,public.career_audit to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('career-cvs','career-cvs',false,5242880,array['application/pdf']) on conflict(id) do nothing;

create view public.published_career_vacancies as
 select id,title,location,employment_type,description,requirements,closing_date,published_at
 from public.career_vacancies where status='published' and (closing_date is null or closing_date >= current_date);
grant select on public.published_career_vacancies to anon,authenticated;
create policy career_public_vacancy_read on public.career_vacancies for select to anon,authenticated
 using(status='published' and (closing_date is null or closing_date >= current_date));

create function private.career_admin(p_actor uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_memberships m where m.user_id=p_actor and m.is_active
   and m.role::text in ('administrator','director_manager','portal_admin'));
$$;

create function public.command_career_vacancy(p_actor uuid,p_id uuid,p_version integer,p_action text,p_payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v public.career_vacancies; v_id uuid;
begin
 if not private.career_admin(p_actor) then raise exception 'admin required' using errcode='42501'; end if;
 if p_action='create' then
   if p_id is not null or p_version is not null then raise exception 'invalid create'; end if;
   insert into public.career_vacancies(title,location,employment_type,description,requirements,closing_date)
   values(p_payload->>'title',p_payload->>'location',p_payload->>'employmentType',p_payload->>'description',p_payload->>'requirements',nullif(p_payload->>'closingDate','')::date)
   returning id into v_id;
 else
   select * into v from public.career_vacancies where id=p_id for update;
   if not found or v.version<>p_version then raise exception 'vacancy changed' using errcode='40001'; end if;
   if p_action='edit' and v.status in ('draft','published') then
     update public.career_vacancies set title=p_payload->>'title',location=p_payload->>'location',employment_type=p_payload->>'employmentType',
       description=p_payload->>'description',requirements=p_payload->>'requirements',closing_date=nullif(p_payload->>'closingDate','')::date,
       version=version+1,updated_at=now() where id=p_id;
   elsif p_action='publish' and v.status in ('draft','closed') then
     if v.closing_date is not null and v.closing_date<current_date then raise exception 'closing date passed'; end if;
     update public.career_vacancies set status='published',published_at=now(),version=version+1,updated_at=now() where id=p_id;
   elsif p_action='close' and v.status='published' then
     update public.career_vacancies set status='closed',version=version+1,updated_at=now() where id=p_id;
   elsif p_action='archive' and v.status in ('draft','closed') then
     update public.career_vacancies set status='archived',version=version+1,updated_at=now() where id=p_id;
   else raise exception 'invalid vacancy transition'; end if;
   v_id:=p_id;
 end if;
 insert into public.career_audit(vacancy_id,actor_user_id,action) values(v_id,p_actor,p_action);
 return v_id;
end; $$;

create function public.submit_career_application(p_vacancy uuid,p_name text,p_email text,p_phone text,p_cover_note text,p_path text,p_sha text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v public.career_vacancies; v_id uuid;
begin
 select * into v from public.career_vacancies where id=p_vacancy for update;
 if not found or v.status<>'published' or (v.closing_date is not null and v.closing_date<current_date) then
   raise exception 'vacancy closed' using errcode='23514'; end if;
 if length(trim(p_name)) not between 2 and 120 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 or length(p_email)>254 or length(p_phone) not between 5 and 40 or length(coalesce(p_cover_note,''))>4000
 or p_path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.pdf$' or p_sha !~ '^[a-f0-9]{64}$' then raise exception 'invalid application'; end if;
 insert into public.career_applications(vacancy_id,name,email,phone,cover_note,cv_path,cv_sha256)
 values(p_vacancy,trim(p_name),lower(trim(p_email)),trim(p_phone),p_cover_note,p_path,p_sha) returning id into v_id;
 insert into public.career_email_outbox(application_id) values(v_id);
 insert into public.career_audit(vacancy_id,application_id,action) values(p_vacancy,v_id,'submitted');
 return v_id;
end; $$;

create function public.update_career_application_stage(p_actor uuid,p_id uuid,p_stage text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.career_admin(p_actor) or p_stage not in ('received','reviewing','shortlisted','declined','hired') then raise exception 'admin required' using errcode='42501'; end if;
 update public.career_applications set stage=p_stage,updated_at=now() where id=p_id;
 if not found then raise exception 'application missing'; end if;
 insert into public.career_audit(application_id,actor_user_id,action) values(p_id,p_actor,'stage:'||p_stage);
end; $$;

create function public.record_career_cv_scan(p_id uuid,p_sha text,p_clean boolean,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if length(trim(p_reference))<3 then raise exception 'scan reference required'; end if;
 update public.career_applications set scan_status=case when p_clean then 'clean' else 'rejected' end,
   scanned_at=now(),scan_reference=p_reference,updated_at=now()
 where id=p_id and cv_sha256=p_sha and scan_status='quarantined';
 if not found then raise exception 'scan target missing'; end if;
end; $$;

revoke all on function private.career_admin(uuid),public.command_career_vacancy(uuid,uuid,integer,text,jsonb),
 public.submit_career_application(uuid,text,text,text,text,text,text),public.update_career_application_stage(uuid,uuid,text),
 public.record_career_cv_scan(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.command_career_vacancy(uuid,uuid,integer,text,jsonb),
 public.submit_career_application(uuid,text,text,text,text,text,text),public.update_career_application_stage(uuid,uuid,text),
 public.record_career_cv_scan(uuid,text,boolean,text) to service_role;

create function public.claim_career_acknowledgements(p_limit integer default 20)
returns table(id uuid,application_id uuid,email text,lease_token uuid) language sql security definer set search_path='' as $$
 with due as (select o.id from public.career_email_outbox o where
   (o.status in ('pending','failed') and o.available_at<=now()) or (o.status='processing' and o.lease_until<now())
   order by o.available_at for update skip locked limit least(greatest(p_limit,1),20)),
 claimed as (update public.career_email_outbox o set status='processing',attempts=attempts+1,
   lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid()
   from due where o.id=due.id returning o.id,o.application_id,o.lease_token)
 select c.id,c.application_id,a.email,c.lease_token from claimed c join public.career_applications a on a.id=c.application_id;
$$;
create function public.finish_career_acknowledgement(p_id uuid,p_token uuid,p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.career_email_outbox set status=case when p_sent then 'sent' when attempts>=8 then 'dead_letter' else 'failed' end,
   available_at=case when p_sent then available_at else now()+make_interval(mins=>least(60,(2^least(attempts,6))::integer)) end,
   sent_at=case when p_sent then now() else sent_at end,lease_until=null,lease_token=null
 where id=p_id and lease_token=p_token and status='processing';
 if not found then raise exception 'acknowledgement lease expired'; end if;
end; $$;
revoke all on function public.claim_career_acknowledgements(integer),public.finish_career_acknowledgement(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.claim_career_acknowledgements(integer),public.finish_career_acknowledgement(uuid,uuid,boolean) to service_role;
