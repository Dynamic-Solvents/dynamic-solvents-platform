begin;

-- Lock both legacy relations before counting so no write can race the guard.
set local lock_timeout = '5s';
lock table public.driver_access_tokens, public.driver_assignment_tokens in access exclusive mode;

do $$
declare
  access_count bigint;
  assignment_count bigint;
begin
  select count(*) into access_count from public.driver_access_tokens;
  select count(*) into assignment_count from public.driver_assignment_tokens;
  if access_count <> 0 or assignment_count <> 0 then
    raise exception 'Legacy driver token drop refused: driver_access_tokens=%, driver_assignment_tokens=%',
      access_count, assignment_count using errcode = '23514';
  end if;
end $$;

-- RESTRICT prevents an unexpected dependency from silently losing access.
drop table public.driver_access_tokens restrict;
drop table public.driver_assignment_tokens restrict;
drop function private.validate_driver_token_assignment() restrict;

commit;
