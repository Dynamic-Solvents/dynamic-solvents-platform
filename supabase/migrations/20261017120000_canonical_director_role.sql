-- Commit this enum addition before the canonical permission migration.
alter type public.portal_role add value if not exists 'director';
