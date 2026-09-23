-- Public vacancies are served through the application API's scoped projection.
-- The view should use the caller's permissions; only the trusted server role
-- may read it directly because the base table has no public table grant.
alter view public.published_career_vacancies set (security_invoker = true);
revoke all on public.published_career_vacancies from public, anon, authenticated;
grant select on public.published_career_vacancies to service_role;
