-- Disable jobs first. Retain plan audit rows and completed family changes.
select cron.unschedule(jobid) from cron.job where jobname in ('roster-main-after-alt','roster-main-after-main');
drop trigger if exists roster_main_invalidate on public.character_master;
drop function if exists private.roster_main_invalidate();
drop function if exists private.run_roster_main_plans();
drop function if exists public.kinojo_roster_main_plan(text,text,bigint,bigint,text,uuid);
