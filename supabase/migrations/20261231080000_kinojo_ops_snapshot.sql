-- Called only from the authenticated BGM admin diagnostics endpoint.
create or replace function public.kinojo_ops_snapshot_v1()
returns jsonb language sql stable security definer set search_path = ''
as $snapshot$
  with recent as materialized (
    select jobid, status, end_time from cron.job_run_details
    order by runid desc limit 80
  )
  select jsonb_build_object(
    'samples',count(*),
    'failures',count(*) filter(where r.status='failed'),
    'lastSuccess',max(r.end_time) filter(where r.status='succeeded'),
    'lastFailure',max(r.end_time) filter(where r.status='failed'),
    'characterEnabled',exists(select 1 from cron.job where active and jobname like 'kinojo-character-refresh-%'),
    'lastCharacter',max(r.end_time) filter(where r.status='succeeded' and j.jobname like 'kinojo-character-refresh-%'),
    'characterFailures',count(*) filter(where r.status='failed' and j.jobname like 'kinojo-character-refresh-%'),
    'dbBytes',pg_catalog.pg_database_size(pg_catalog.current_database())
  ) from recent r left join cron.job j using(jobid);
$snapshot$;
revoke all on function public.kinojo_ops_snapshot_v1() from public,anon,authenticated;
grant execute on function public.kinojo_ops_snapshot_v1() to service_role;
