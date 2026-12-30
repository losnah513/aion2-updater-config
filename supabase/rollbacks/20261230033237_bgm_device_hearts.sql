begin;
-- Keep vote records and counts intact for recovery.
drop function public.kinojo_bgm_hearts_v2(uuid,text,uuid);
drop function public.kinojo_home_bgm_likes_v1(uuid,text,boolean);
alter function public.kinojo_bgm_daily_retired(uuid,text,boolean) rename to kinojo_home_bgm_likes_v1;
grant execute on function public.kinojo_home_bgm_likes_v1(uuid,text,boolean) to service_role;
commit;
