-- PostgreSQL requires a newly added enum value to be committed before other
-- migration statements can use it.
alter type public.portal_role add value if not exists 'subcontractor';
