-- KINOJO guarded daily retention & physical storage measurements, KST
set local lock_timeout='1200ms';
do $$ begin
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_payload_seven_day_candidates_v515') is distinct from 'd7de3af64f0d81719ca39a301eb96bff' then raise exception 'Concurrent change in kinojo_payload_seven_day_candidates_v515';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kj_basic_snapshot') is distinct from '1facca052570c30599b1b30360524bc2' then raise exception 'Concurrent change in kj_basic_snapshot';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kj_expand') is distinct from 'e914a453d7d9b7b7862a8d757850c7ca' then raise exception 'Concurrent change in kj_expand';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_snapshot_parser_text') is distinct from 'e3ac4c03836daeb8a94083ad57b24d71' then raise exception 'Concurrent change in kinojo_snapshot_parser_text';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_cron_run_history_cleanup_v520') is distinct from '918e9e06063b9698d72c12737893d97b' then raise exception 'Concurrent change in kinojo_cron_run_history_cleanup_v520';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kj_daily_retention') is distinct from 'f320b98abced21ae94c9e22a0d5ada0c' then raise exception 'Concurrent change in kj_daily_retention';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_cleanup_note') is distinct from 'aea22c0f1693d70a51f704c0b5130606' then raise exception 'Concurrent change in kinojo_cleanup_note';end if;
end $$;
CREATE OR REPLACE FUNCTION private.kinojo_payload_seven_day_candidates_v515(p_after_id bigint DEFAULT 0, p_limit integer DEFAULT 50)
 RETURNS TABLE(id bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
with eligible as materialized (
  select p.id,p.session_id,p.source_snapshot_id,p.lookup_order
  from public.extension_character_payloads p
  join public.updater_sessions s on s.session_id=p.session_id
  where p.id>coalesce(p_after_id,0)
    and p.received_at<statement_timestamp()-interval '7 days'
    and p.master_sync_status='synced' and p.growth_review_status='reviewed'
    and s.status in ('completed','failed','cancelled','expired','error')
    and s.finished_at<statement_timestamp()-interval '7 days'
    -- Early cleanup is restricted to completed sessions. Keep the archived queue exception at 30 days.
    and (s.status='completed' or s.finished_at<statement_timestamp()-interval '30 days')
), latest as materialized (
  select distinct on (coalesce(e.server_id,2002),
    public.kinojo_normalize_character_name(e.character_name)) e.id
  from public.extension_character_payloads e
  order by coalesce(e.server_id,2002),
    public.kinojo_normalize_character_name(e.character_name),e.received_at desc,e.id desc
), protected as materialized (
  select latest_payload_id id from public.character_master
  union select latest_pve_payload_id from public.character_master
  union select latest_pvp_payload_id from public.character_master
  union select payload_id from public.character_stat_sources
  union select latest_payload_id from public.ranking_entries
  union select payload_id from public.lookup_session_targets
  union select source_payload_id from public.character_history
  union select id from latest
), protected_snapshots as materialized (
  select s.id from public.lookup_snapshots s join public.character_master m on s.snapshot_uid=m.latest_snapshot_uid
  union select legion_source_snapshot_id from public.character_master
  union select snapshot_id from public.character_skill_current_state
  union select snapshot_id from public.character_stat_sources
), protected_sessions as materialized (
  select session_id from public.updater_runtime_jobs
    where coalesce(status,'') not in ('completed','failed','cancelled','expired','error')
  union select session_id from public.lookup_batches
    where coalesce(status,'') not in ('completed','failed','cancelled','expired','error')
  union select q.session_id from public.google_list_sheet_sync_queue q where q.sync_status not in ('synced','obsolete')
 and not exists(select 1 from private.kinojo_completed_runtime_archive_v511 a
 join public.updater_sessions u on u.session_id=a.session_id
 cross join private.kinojo_storage_budget_control_v549 b
 where a.session_id=q.session_id and a.finished_at<statement_timestamp()-interval '30 days'
 and u.status in ('completed','failed','cancelled','expired','error')
 and u.finished_at<statement_timestamp()-interval '30 days'
 and b.singleton and b.enabled and b.backup_verified_at is not null
 and not exists(select 1 from public.extension_character_payloads initial where initial.session_id=q.session_id
  and initial.id<=coalesce((b.initial_highwater->>'evidence')::bigint,0)))
)
select p.id from eligible p
where not exists(select 1 from protected k where k.id=p.id)
  and not exists(select 1 from protected_snapshots k where k.id=p.source_snapshot_id)
  and not exists(select 1 from protected_sessions k where k.session_id=p.session_id)
  and not exists(select 1 from public.lookup_session_targets t
    where t.session_id=p.session_id and t.lookup_order=p.lookup_order
      and t.target_status is distinct from 'lookup_done')
order by p.id limit least(50,greatest(1,coalesce(p_limit,50)));
$function$;
CREATE OR REPLACE FUNCTION private.kj_basic_snapshot(j jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
 with reduced as (select case when jsonb_typeof(j#>'{officialRaw,info,profile}')='object'
 and jsonb_typeof(j#>'{officialRaw,equipment,equipment,equipmentList}')='array'
 and length(j->>'profileHtml')>0 then
 jsonb_set(j,'{officialRaw}',jsonb_build_object('tier','basic',
 'info',(j#>'{officialRaw,info}')-array['ranking','daevanion'],
 'equipment',(j#>'{officialRaw,equipment}')-'equipment'))
 else j end as v)
 select case when v#>>'{officialRaw,tier}'='basic' and not (j ? 'profile_html')
   and jsonb_typeof(j->'profileHtml')='string' and length(j->>'profileHtml')>0
   and j->'profileHtml'=j->'pageText' and j is distinct from v
 then jsonb_set(v-'profileHtml','{officialRaw,profileCopy}','true') else v end from reduced
$function$;
CREATE OR REPLACE FUNCTION private.kj_expand(sid bigint, raw jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare data jsonb;
begin
 if raw#>'{officialRaw,profileCopy}'='true'::jsonb and raw#>>'{officialRaw,tier}'='basic' and raw ? 'pageText' and not raw ? 'profileHtml' then
   raw:=jsonb_set(raw#-'{officialRaw,profileCopy}','{profileHtml}',raw->'pageText');
 end if;
 if (raw#>'{officialRaw,equipment,equipment}') ? '_kjRef' then
  select b.equipment into strict data from private.kj_block_links l join private.kj_blocks b on b.id=l.block_id where l.snapshot_id=sid and b.id::text=raw#>>'{officialRaw,equipment,equipment,_kjRef}';
  return jsonb_set(raw,'{officialRaw,equipment,equipment}',data);
 end if;
 return raw;
end $function$;
CREATE OR REPLACE FUNCTION public.kinojo_snapshot_parser_text(p_raw_payload jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select concat_ws(
    chr(10),
    nullif(case when p_raw_payload#>'{officialRaw,profileCopy}'='true'::jsonb
    and p_raw_payload#>>'{officialRaw,tier}'='basic' and not p_raw_payload ? 'profileHtml'
    then public.kinojo_json_text(p_raw_payload,'pageText')
    else public.kinojo_json_text(p_raw_payload, 'profileHtml', 'profile_html') end, ''),
    nullif(public.kinojo_json_text(p_raw_payload, 'pageText', 'text', 'rawText', 'bodyText'), ''),
    nullif(public.kinojo_json_text(p_raw_payload, 'visibleText', 'visible_text', 'bodyInnerText'), '')
  );
$function$;

CREATE OR REPLACE FUNCTION private.kinojo_cron_run_history_cleanup_v520(p_dry_run boolean DEFAULT true, p_limit integer DEFAULT 2000)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
 SET statement_timeout TO '10s'
 SET lock_timeout TO '500ms'
AS $function$
declare
  v_cutoff timestamptz := statement_timestamp()-interval '7 days';
  v_limit integer := least(2000,greatest(1,coalesce(p_limit,2000)));
  v_count integer;
begin
  if not pg_try_advisory_xact_lock(520,520) then
    return jsonb_build_object('ok',true,'busy',true,'deleted',0);
  end if;
  if coalesce(p_dry_run,true) then
    select count(*) into v_count from (
      select runid from cron.job_run_details
      where (end_time<v_cutoff or (status='succeeded' and end_time<statement_timestamp()-interval '3 days'
       and runid not in (select max(runid) from cron.job_run_details group by jobid))) order by runid limit v_limit
    ) eligible;
    return jsonb_build_object('ok',true,'dryRun',true,'candidates',v_count,
      'deleted',0,'retentionDays',7,'successRetentionDays',3);
  end if;
  with eligible as (
    select runid from cron.job_run_details
    where (end_time<v_cutoff or (status='succeeded' and end_time<statement_timestamp()-interval '3 days'
       and runid not in (select max(runid) from cron.job_run_details group by jobid))) order by runid limit v_limit
    for update skip locked
  )
  delete from cron.job_run_details d using eligible e where d.runid=e.runid;
  get diagnostics v_count=row_count;
  return jsonb_build_object('ok',true,'dryRun',false,'deleted',v_count,
    'retentionDays',7,'successRetentionDays',3);
end;
$function$;


-- Equal identity fields are recoverable from after_data. Keep old and new power and item levels in place.
create function private.kj_event_before(b jsonb,a jsonb) returns jsonb language sql immutable set search_path=pg_catalog as $$
 select case when b->'_kjIdentity'='true'::jsonb then (b-'_kjIdentity')||jsonb_build_object(
 'server_id',a->'server_id','char_key',a->'char_key','id',a->'id','character_name',a->'character_name') else b end
$$;
revoke all on function private.kj_event_before(jsonb,jsonb) from public,anon,authenticated;
create function private.kj_event_trim() returns integer language plpgsql set search_path=pg_catalog set lock_timeout='400ms' as $$
declare n int;
begin
 if not exists(select from private.kinojo_storage_budget_control_v549 where singleton and enabled and backup_verified_at is not null)
 or not pg_try_advisory_xact_lock(501,501) or private.kinojo_storage_reclaim_active_v553() then return -1;end if;
 with src as materialized (
  select m.id,m.before_data b,m.after_data a,
  (m.before_data-array['id','server_id','char_key','character_name'])||'{"_kjIdentity":true}'::jsonb slim
  from public.master_sync_events m
  where m.status='synced' and m.event_type='update_master' and m.created_at<now()-interval '7 days'
   and m.before_data ?& array['id','server_id','char_key','character_name','latest_payload_id']
   and not m.before_data ? '_kjIdentity'
   and m.before_data-'latest_payload_id'=m.after_data-'latest_payload_id'
   and exists(select 1 from private.kinojo_storage_completed_sessions_v549(interval '7 days') c where c.session_id=m.session_id)
  order by m.id limit 500 for update of m skip locked
 )
 update public.master_sync_events m set before_data=src.slim from src where m.id=src.id
 and private.kj_event_before(src.slim,src.a)=src.b and pg_column_size(src.slim)<pg_column_size(src.b);
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function private.kj_event_trim() from public,anon,authenticated;

CREATE OR REPLACE FUNCTION private.kj_daily_retention(k text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
 SET lock_timeout TO '500ms'
AS $function$
declare a jsonb; b jsonb; n int:=0; st text:='OK';
begin
 if private.kinojo_storage_reclaim_active_v553() or not pg_try_advisory_xact_lock(501,501) then st:='BUSY';
 else
 case k
 when 'ranking' then
  if not exists(select from private.kinojo_storage_budget_control_v549 where singleton and enabled and backup_verified_at is not null) then raise exception 'retention disabled';end if;
  a:=private.kinojo_ranking_replica_cleanup_v507(false,4);
  n:=coalesce((a->>'itemsDeleted')::int,0)+coalesce((a->>'ownersDeleted')::int,0)+coalesce((a->>'scopesDeleted')::int,0);
 when 'sync' then
  n:=private.kj_event_trim();
  if n<0 then st:='BUSY';n:=0;end if;
 when 'compact' then
  a:=private.kinojo_storage_compact_v549(false,50,null);
  select coalesce(sum((value->>'changed')::int),0) into n from jsonb_each(a->'counts');
 when 'diagnostic' then
  a:=private.kinojo_snapshot_diagnostic_cleanup_v508(false,25);
  b:=private.kinojo_payload_evidence_cleanup_v509(false,25);
  n:=coalesce((a->>'compacted')::int,0)+coalesce((b->>'compacted')::int,0);
 when 'payload' then
  a:=private.kinojo_payload_seven_day_cleanup_v515(false,50);
  n:=coalesce((a->>'deleted')::int,0);
 when 'phrase' then
  delete from public.kinojo_review_phrase_usage where id in(select id from public.kinojo_review_phrase_usage where used_at<now()-interval '7 days' order by id limit 3000 for update skip locked);
  get diagnostics n=row_count;
 when 'detail' then
  -- Never delete a projected job, a referenced item/board, or the latest successful job.
  delete from public.character_detail_refresh_jobs where id in (
   select j.id from public.character_detail_refresh_jobs j
   where j.arcana_only and j.status='completed' and j.created_at>='2026-12-23 08:39+09'
   and j.completed_at < now()-interval '7 days'
   and not exists(select from private.arcana_skill_projection p where p.job_id=j.id)
   and not exists(select from public.character_equipment_detail_latest e where e.refresh_job_id=j.id)
   and not exists(select from public.character_daevanion_detail_latest b where b.refresh_job_id=j.id)
   and exists(select from public.character_detail_refresh_jobs n where n.character_master_id=j.character_master_id and n.arcana_only and n.status='completed' and n.completed_at>j.completed_at)
   order by j.completed_at limit 100 for update skip locked);
  get diagnostics n=row_count;
 when 'session' then
  delete from public.updater_session_progress_current x where x.session_id in (
   select x.session_id from public.updater_session_progress_current x where x.terminal_at<now()-interval '30 days' and x.updated_at<now()-interval '30 days' and x.session_status in ('completed','failed','error','expired','cancelled') and exists(select from private.kinojo_completed_runtime_archive_v511 a where a.session_id=x.session_id)
   order by x.terminal_at limit 50 for update skip locked);
  get diagnostics n=row_count;
 else raise exception 'unknown retention';
 end case;
 if a->>'ok'='false' or b->>'ok'='false' then raise exception 'cleanup guard rejected';end if;
 if a->>'busy'='true' or b->>'busy'='true' then st:='BUSY';end if;
 end if;
 insert into private.kj_daily_results values(k,floor(extract(epoch from statement_timestamp())/60)::int,now(),st,n)
 on conflict(task,slot) do update set ran=excluded.ran,state=excluded.state,changed=private.kj_daily_results.changed+excluded.changed;
 delete from private.kj_daily_results where ran<now()-interval '8 days';
 return jsonb_build_object('state',st,'changed',n);
end $function$;


create table private.kj_size_log (
 day_kst date not null, phase text not null, measured timestamptz not null, bytes bigint not null, sizes jsonb not null,
 primary key(day_kst,phase)
);
alter table private.kj_size_log enable row level security;
revoke all on private.kj_size_log from public,anon,authenticated;
create function private.kj_size_take(p text) returns bigint language plpgsql set search_path=pg_catalog set lock_timeout='350ms' as $$
declare t timestamptz:=clock_timestamp(); d date:=(t at time zone 'Asia/Seoul')::date; b bigint; sizes_json jsonb;
begin
 if p not in ('before','after','weekly','install','verified') then raise exception 'unknown measurement';end if;
 select jsonb_object_agg(n.nspname||'.'||c.relname,pg_total_relation_size(c.oid)) into sizes_json
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where c.relkind in ('r','m') and n.nspname in ('private','public','cron','net','storage','auth','supabase_migrations');
 b:=pg_database_size(current_database());
 insert into private.kj_size_log values(d,p,t,b,sizes_json) on conflict do nothing;
 delete from private.kj_size_log where day_kst<d-30;
 return b;
end $$;
revoke all on function private.kj_size_take(text) from public,anon,authenticated;
create function private.kj_size_notice() returns text language sql stable set search_path=pg_catalog as $$
 with t as (select (now() at time zone 'Asia/Seoul')::date-
 (case when (now() at time zone 'Asia/Seoul')::time<time '04:00' then 1 else 0 end) as d),
 x as (select d,b.bytes pre,a.bytes post,y.bytes prior from t
 left join private.kj_size_log b on b.day_kst=d and b.phase='before'
 left join private.kj_size_log a on a.day_kst=d and a.phase='after'
 left join private.kj_size_log y on y.day_kst=d-1 and y.phase='after')
 select case
 when post is null or pre is null then case when exists(select from private.kj_size_log where day_kst<d) then 'DB 측정 누락 · 예약 작업 확인 필요' else 'DB 일일 측정 대기' end
 else (case when post>prior then '⚠ DB 하루 순증가 '||round((post-prior)/1e6,3)||'MB'
 when prior is null then 'DB 첫 측정' else 'DB 하루 순변동 '||round((post-prior)/1e6,3)||'MB' end)
 ||' · '||to_char(d,'MM/DD')||' 새벽 정리 전 '||round(pre/1e6,3)||'MB → 후 '||round(post/1e6,3)||'MB'
 ||coalesce(' · 정리 외 시간 변동 '||round((pre-prior)/1e6,3)||'MB','')
 end from x
$$;
revoke all on function private.kj_size_notice() from public,anon,authenticated;

CREATE OR REPLACE FUNCTION private.kinojo_cleanup_note()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
with failures as (
 select count(*) n,count(*) filter(where r.return_message like '%statement timeout%') t
 from cron.job_run_details r join cron.job j on j.jobid=r.jobid
 where r.start_time>=now()-interval '7 days' and r.status='failed'
 and j.jobname like 'kinojo-%' and j.jobname ~ '(cleanup|retention|seven-day-summary|storage-capacity-watch)'
), expired as (
 select count(*) n from cron.job_run_details where end_time<now()-interval '7 days' or (status='succeeded' and end_time<now()-interval '3 days' and runid not in (select max(runid) from cron.job_run_details group by jobid))
)
select private.kj_size_notice()||' · '||format('최근 7일 정리·점검 실패 %s회 (시간 초과 %s회) · 성공 3일·기타 7일 경과 로그 %s건 대기 · 매일 2시간 간격 정리. ',f.n,f.t,e.n)
|| (select format('최근 24시간 일일 정리 %s건 처리 · 잠금/작업 중 보류 %s회 · ',coalesce(sum(changed),0),count(*) filter(where state='BUSY')) from private.kj_daily_results where ran>now()-interval '24 hours')
||coalesce((select format('%s 점검 · %sMB · 공간 회수 %s · 정리 후보 %s',
 to_char(c.checked_at at time zone 'Asia/Seoul','MM/DD HH24:MI'),round(c.bytes/1000000.0,2),
 case when c.due then '필요' else '기준 미만' end,
 coalesce((select string_agg(key||' '||value||case when value::int>=50 then '건 이상' else '건' end,', ' order by key)
 from jsonb_each_text(c.pending) where value::int>0),'없음')) from private.kinojo_cleanup_check c),'수요일 08:10 점검 예정') || coalesce((select format(' · 순위 상세 %sMB',round(ranking_bytes/1000000.0,2)) from private.kinojo_cleanup_check where ranking_bytes is not null),'')
from failures f cross join expired e
$function$;

do $$
begin
 perform cron.schedule('kinojo-size-before','59 17 * * *',$j$select private.kj_size_take('before');$j$);
 perform cron.schedule('kinojo-size-after','59 18 * * *',$j$select private.kj_size_take('after');$j$);
 perform cron.schedule('kinojo-size-weekly','12 23 * * 2',$j$select private.kj_size_take('weekly');$j$);
 perform cron.schedule('kinojo-ranking-daily-retention','1,33 18 * * *',$j$set statement_timeout='20s';select private.kj_daily_retention('ranking');$j$);
 perform cron.schedule('kinojo-sync-daily-retention','9,41 18 * * *',$j$set statement_timeout='15s';select private.kj_daily_retention('sync');$j$);
 perform private.kj_size_take('install');
end $$;