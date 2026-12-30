begin;
-- Restore the previous Edge version before removing the v3 endpoint. Keep all votes and counts.
drop function public.kinojo_bgm_hearts_v3(uuid,text,uuid,text);
commit;
