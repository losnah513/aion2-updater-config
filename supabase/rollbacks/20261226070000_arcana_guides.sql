begin;
drop function if exists public.kj_arcana_share(text), public.kj_arcana_guide(uuid);
-- Keep snapshots private for recovery. Leave expiry in place for the promised retention period.
notify pgrst, 'reload schema';
commit;
