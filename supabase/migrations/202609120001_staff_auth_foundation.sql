-- Extend roles separately: PostgreSQL requires new enum values to be committed
-- before a later migration can use them.
alter type public.portal_role add value if not exists 'portal_admin';
alter type public.portal_role add value if not exists 'staff';
