set local lock_timeout='1200ms';
do $$ begin
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_admin_server_routines_v533') is distinct from 'b112233c954840bdff83b8124ac043ae' then raise exception 'Concurrent change in kinojo_admin_server_routines_v533';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_lookup_reuse_candidate_v276') is distinct from '1b1d6608421afceebcefa7ca5d0434c4' then raise exception 'Concurrent change in kinojo_lookup_reuse_candidate_v276';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_storage_capacity_tick_v553') is distinct from 'ddf4d0e19b0713359371217d9316a4d4' then raise exception 'Concurrent change in kinojo_storage_capacity_tick_v553';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_deferred_ranking_snapshot_tick') is distinct from 'a0b3f4b12f9c31888960d0aa860aebdc' then raise exception 'Concurrent change in kinojo_deferred_ranking_snapshot_tick';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kinojo_storage_compact_v549') is distinct from 'ab29a6801a9f3253caae62a0a098f0ef' then raise exception 'Concurrent change in kinojo_storage_compact_v549';end if;
if (select md5(pg_get_functiondef(oid)) from pg_proc where proname='kj_daily_retention') is distinct from '4316909829c21f2c1d02c19a60413aa3' then raise exception 'Concurrent change in kj_daily_retention';end if;
end $$;
CREATE OR REPLACE FUNCTION public.kinojo_admin_server_routines_v533(p_session_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'cron'
 SET statement_timeout TO '5s'
AS $function$
declare v_actor jsonb; v_now timestamptz:=clock_timestamp(); v_rows jsonb; v_note text;
begin
  v_actor:=public.kinojo_web_admin_actor_v323(p_session_token);
  if coalesce((v_actor->>'level')::integer,0)<3 then
    return jsonb_build_object('ok',false,'code','ADMIN_ACCESS_REQUIRED','message','관리자 권한이 필요합니다.');
  end if;
  v_note:=private.kinojo_cleanup_note();
  -- Include the full weekly window; never select return_message/command.
  with latest as (
    select r.jobid,r.runid,r.status,r.start_time,r.end_time
    from cron.job_run_details r join (
      select jobid,max(runid) runid from cron.job_run_details
       where start_time>=v_now-interval '7 days' group by jobid
    ) m using (jobid,runid)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',j.jobid,
    'name',case j.jobname
      when 'kinojo-character-refresh-6h-v377' then '캐릭터 공식 조회'
      when 'kinojo-character-refresh-main2-v555' then '캐릭터 공식 조회 · 본캐'
      when 'kinojo-character-refresh-alt-v555' then '캐릭터 공식 조회 · 부캐'
      when 'kinojo-sanctuary-sheet-sync-12h-v377' then '성역 시트 동기화'
      when 'kinojo-member-image-cleanup-v364' then '회원 이미지 정리'
      when 'kinojo-ranking-snapshot-cleanup-v401' then '이전 순위 스냅샷 정리'
      when 'kinojo-updater-run-report-cleanup-v421' then '조회 실행 보고서 정리'
      when 'kinojo-character-growth-rollup-cleanup-v425' then '성장 요약 기록 정리'
      when 'kinojo-character-growth-raw-cleanup-v443' then '성장 원본 기록 정리'
      when 'kinojo-deferred-ranking-hof' then '순위·명예의 전당 공개 대기 확인'
      when 'kinojo-snapshot-raw-retention-v501' then '조회 원본 보관 정리'
      when 'kinojo-completed-runtime-retention-v511' then '완료된 실행 기록 정리'
      when 'kinojo-superseded-snapshot-retention-v512' then '대체된 조회 원본 정리'
      when 'kinojo-snapshot-seven-day-summary-v514' then '7일 지난 조회 원본 요약'
      when 'kinojo-payload-post-detail-cleanup-v515' then '상세 저장 후 수집 자료 정리'
      when 'kinojo-intake-post-detail-cleanup-v516' then '상세 저장 후 수집 접수 기록 정리'
      when 'kinojo-storage-capacity-watch-v553' then 'DB 용량 확인·자동 공간 회수'
      when 'kinojo-cron-run-history-retention-v520' then '서버 예약 실행 기록 정리'
      when 'kinojo-detail-retention' then '이전 아르카나 상세 작업 정리'
      when 'kinojo-phrase-retention' then '7일 지난 성장 평가 문구 이력 정리'
      when 'kinojo-session-retention' then '보관 확인된 30일 경과 진행 상태 정리'
      when 'kinojo-diagnostic-retention' then '조회 진단·장비 근거 정리'
      when 'kinojo-post-cleanup-check' then '주간 정리 결과·공간 회수 점검'
      else '기타 서버 작업 #'||j.jobid::text end,
    'description',case when j.jobname='kinojo-post-cleanup-check' then v_note when j.jobname IN ('kinojo-character-refresh-6h-v377','kinojo-character-refresh-main2-v555','kinojo-character-refresh-alt-v555')
      then private.kinojo_character_schedule_summary_v555() when j.jobname='kinojo-deferred-ranking-hof'
      then '공개 조건을 확인하며, 매번 순위를 새로 만드는 작업은 아닙니다.' else null end,
    'active',j.active,'scheduleKst',p.preview->>'label',
    'frequency',p.preview->>'frequency',
    'scheduleEntries',(
      select coalesce(jsonb_agg(e||jsonb_build_object('description',
        case when j.jobname='kinojo-post-cleanup-check' then v_note when j.jobname IN ('kinojo-character-refresh-6h-v377','kinojo-character-refresh-main2-v555','kinojo-character-refresh-alt-v555')
          then case when NOT ((SELECT character_main_times FROM public.kinojo_server_automation_settings WHERE automation_key='character_refresh') ? (e->>'timeKst')) then '부캐 공식 조회' else '본캐 공식 조회' end else null end
      ) order by (e->>'minuteOfDay')::int),'[]'::jsonb)
      from jsonb_array_elements(coalesce(p.preview->'entries','[]'::jsonb)) e
    ),
    'nextRunAt',case when j.active then p.preview->'nextRunAt' else 'null'::jsonb end,
    'lastStatus',l.status,'lastStartedAt',l.start_time,'lastFinishedAt',l.end_time
  ) order by case when j.jobname IN ('kinojo-character-refresh-6h-v377','kinojo-character-refresh-main2-v555','kinojo-character-refresh-alt-v555') then 0 else 1 end,j.jobid),'[]'::jsonb)
    into v_rows from cron.job j
    left join latest l on l.jobid=j.jobid
    cross join lateral (select private.kinojo_cron_preview_v533(j.schedule,v_now) preview) p
   where j.jobname like 'kinojo-%';
  return jsonb_build_object('ok',true,'storageBudget',private.kinojo_storage_budget_status_v549(),'timezone','Asia/Seoul','generatedAt',v_now,
    'characterScheduleSummary',private.kinojo_character_schedule_summary_v555(),
    'automationHealth',private.kj_health(),'historyNote',v_note||' · 최근 실행은 각 작업 전체의 최신 예약 호출 결과입니다. 캐릭터별 조회 결과는 캐릭터 관리에서 확인하세요.',
    'characterSchedule',(SELECT jsonb_build_object('mainTimes',character_main_times,'altTime',(SELECT t FROM jsonb_array_elements_text(schedule_kst)t WHERE NOT character_main_times ? t LIMIT 1),'revision',character_schedule_revision,'canEdit',coalesce((v_actor->>'level')::int,0)>=5,'running',running) FROM public.kinojo_server_automation_settings WHERE automation_key='character_refresh'),'routines',v_rows);
end;
$function$
;
-- Public manifests keep the existing read contract. Only a changed campaign set needs reconciliation.
create table private.kj_banner_checked(page text primary key);
alter table private.kj_banner_checked enable row level security;
revoke all on private.kj_banner_checked from public,anon,authenticated;
create function private.kj_banner_dirty() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(6523,1);
 delete from private.kj_banner_checked;
 return null;
end $$;
revoke all on function private.kj_banner_dirty() from public,anon,authenticated;
create trigger kj_banner_dirty after insert or update or delete or truncate on private.kinojo_banner_event_groups_v391 for each statement execute function private.kj_banner_dirty();
create trigger kj_banner_dirty after insert or update or delete or truncate on public.kinojo_banner_campaigns for each statement execute function private.kj_banner_dirty();
create function public.kj_banner_read(p_page_code text,p_slot_code text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare p text:=upper(trim(p_page_code)); r jsonb;
begin
 if not exists(select from private.kj_banner_checked where page=p) then
   r:=public.kinojo_banner_event_all_targets_reconcile_v471(p);
   if r->>'ok' is distinct from 'true' then return r;end if;
   if p is not null and pg_try_advisory_xact_lock(6523,1) then
     -- Recheck after the invalidation fence, never mark a stale read clean.
     r:=public.kinojo_banner_event_all_targets_reconcile_v471(p);
     if r->>'ok' is distinct from 'true' then return r;end if;
     if r->>'alreadyCurrent'='true' then insert into private.kj_banner_checked values(p) on conflict do nothing;end if;
   end if;
 end if;
 return public.kinojo_banner_manifest_v409(p,p_slot_code);
end $$;
revoke all on function public.kj_banner_read(text,text) from public,anon,authenticated;
grant execute on function public.kj_banner_read(text,text) to service_role;
CREATE OR REPLACE FUNCTION public.kinojo_lookup_reuse_candidate_v276(p_session_id text, p_session_token text, p_target_id bigint, p_max_age_seconds integer DEFAULT 900)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_hint jsonb;
  v_valid jsonb;
  v_target public.lookup_session_targets%rowtype;
  v_snapshot public.lookup_snapshots%rowtype;
  v_max_age integer := greatest(60,least(coalesce(p_max_age_seconds,900),3600));
begin
  v_valid := public.kinojo_validate_updater_session(p_session_id,p_session_token);
  if coalesce((v_valid->>'ok')::boolean,false) is not true then return v_valid; end if;

  select * into v_target
  from public.lookup_session_targets
  where id=p_target_id
    and session_id=p_session_id;

  if not found then
    return jsonb_build_object('ok',false,'code','TARGET_NOT_FOUND','message','공식 원본 재사용 Target을 찾지 못했습니다.');
  end if;

  -- Internal hint only. Any unknown identity or queued guest takes the existing verified path.
  if auth.role()='service_role' and not exists(select from private.kj_arcana_pending where sid=v_target.server_id) then
    select jsonb_build_object('sid',m.server_id,'name',m.character_name,'key',m.char_key::text,'mid',coalesce(i.mid,0))
    into v_hint from public.character_master m left join private.kj_arcana_interest i
      on i.mid=m.id and (i.ck is null or i.ck=m.char_key::text)
    where m.server_id=v_target.server_id and m.character_name=v_target.character_name
      and m.is_active and not m.lookup_excluded and not m.visibility_excluded and nullif(m.char_key::text,'') is not null;
  end if;
  select * into v_snapshot
  from public.kj_snapshot_read s
  where s.server_id=v_target.server_id
    and public.kinojo_normalize_character_name(s.character_name)=public.kinojo_normalize_character_name(v_target.character_name)
    and s.session_id<>p_session_id
    and s.created_at>=clock_timestamp()-make_interval(secs=>v_max_age)
    and s.status='OK'
    and s.intake_status='received'
    and jsonb_typeof(s.raw_payload->'officialRaw')='object'
    and jsonb_typeof(s.raw_payload#>'{officialRaw,info}')='object'
    and jsonb_typeof(s.raw_payload#>'{officialRaw,equipment}')='object'
  order by s.created_at desc,s.id desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok',true,
      'arcanaTier',v_hint,'reusable',false,
      'maxAgeSeconds',v_max_age,
      'message','제한시간 안에 재사용할 공식 원본이 없습니다.'
    );
  end if;

  return jsonb_build_object(
    'ok',true,
    'arcanaTier',v_hint,'reusable',true,
    'snapshotId',v_snapshot.id,
    'sourceSessionId',v_snapshot.session_id,
    'createdAt',v_snapshot.created_at,
    'ageSeconds',greatest(0,extract(epoch from (clock_timestamp()-v_snapshot.created_at))::integer),
    'maxAgeSeconds',v_max_age,
    'snapshot',v_snapshot.raw_payload
  );
end;
$function$
;

create function private.kj_watch_minutes(bytes bigint,working boolean) returns integer language sql immutable set search_path=pg_catalog as $$
 select case when working is not false or bytes is null or bytes>=400000000 then 1 when bytes>=300000000 then 3 else 5 end
$$;
revoke all on function private.kj_watch_minutes(bigint,boolean) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION private.kinojo_storage_capacity_tick_v553()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
 SET "TimeZone" TO 'UTC'
 SET statement_timeout TO '5s'
 SET lock_timeout TO '300ms'
AS $function$
DECLARE b private.kinojo_storage_budget_control_v549%rowtype;v_bytes bigint;v_id bigint;v_token text;v_now timestamptz:=clock_timestamp();
BEGIN
 IF NOT pg_try_advisory_xact_lock(553,553) THEN RETURN jsonb_build_object('ok',true,'operation','BUSY');END IF;
 BEGIN SELECT * INTO STRICT b FROM private.kinojo_storage_budget_control_v549 WHERE singleton FOR UPDATE NOWAIT;
 EXCEPTION WHEN lock_not_available THEN RETURN jsonb_build_object('ok',true,'operation','BUSY');END;
 IF NOT b.enabled OR NOT b.reclaim_enabled THEN RETURN jsonb_build_object('ok',true,'operation','DISABLED');END IF;
 -- Check the scheduler every minute. Skip the size scan and write while idle.
 IF NOT b.reclaim_latched AND b.capacity_checked_at IS NOT NULL
 AND date_trunc('minute',v_now) < date_trunc('minute',b.capacity_checked_at)+make_interval(mins=>private.kj_watch_minutes(b.last_database_bytes,false))
 AND NOT private.kinojo_storage_reclaim_active_v553()
 AND NOT EXISTS(select from public.character_detail_refresh_jobs where status in ('queued','running','waiting','processing'))
 AND NOT (extract(hour from v_now)=18) THEN
   RETURN jsonb_build_object('ok',true,'operation','BELOW_THRESHOLD');
 END IF;
 v_bytes:=pg_database_size(current_database());
 UPDATE private.kinojo_storage_budget_control_v549 SET last_database_bytes=v_bytes,capacity_checked_at=v_now WHERE singleton;
 IF NOT private.kinojo_storage_reclaim_due_v553(v_bytes,b.reclaim_latched) AND NOT b.reclaim_latched
 THEN RETURN jsonb_build_object('ok',true,'operation','BELOW_THRESHOLD');END IF;
 IF v_bytes<=b.steady_bytes THEN
  UPDATE private.kinojo_storage_budget_control_v549 SET reclaim_latched=false,reclaim_status='IDLE',reclaim_tables_done='{}',reclaim_had_deferred=false,reclaim_retry_at=NULL WHERE singleton;
  RETURN jsonb_build_object('ok',true,'operation','BELOW_THRESHOLD');END IF;
 IF b.reclaim_lease_until>v_now OR b.reclaim_retry_at>v_now OR b.reclaim_dispatched_at>v_now-interval '90seconds'
 THEN RETURN jsonb_build_object('ok',true,'operation','WAITING');END IF;
 IF private.kinojo_storage_reclaim_active_v553() THEN RETURN jsonb_build_object('ok',true,'operation','ACTIVE_WORK');END IF;
 SELECT decrypted_secret INTO v_token FROM vault.decrypted_secrets WHERE name='kinojo_server_automation_cron_token' ORDER BY created_at DESC LIMIT 1;
 IF nullif(v_token,'') IS NULL THEN RETURN jsonb_build_object('ok',false,'code','CONFIGURATION_MISSING');END IF;
 SELECT net.http_post(url:='https://josvoltpktvwysrasffq.supabase.co/functions/v1/kinojo-storage-maintenance',
  headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('action','maintain','cronToken',v_token),timeout_milliseconds:=60000) INTO v_id;
 UPDATE private.kinojo_storage_budget_control_v549 SET reclaim_dispatched_at=v_now,reclaim_request_id=v_id,
  reclaim_status='QUEUED',reclaim_latched=true WHERE singleton;
 RETURN jsonb_build_object('ok',true,'operation','QUEUED');
END
$function$
;

CREATE OR REPLACE FUNCTION private.kinojo_deferred_ranking_snapshot_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private', 'public'
 SET lock_timeout TO '2s'
 SET statement_timeout TO '50s'
AS $function$
declare
 s private.character_snapshot_dispatch%rowtype;
 newest bigint; earliest timestamptz; candidate_status text; next_scope_value smallint;
 result jsonb; action_name text; source_name text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('kinojo-deferred-ranking-hof',0)) then
  return jsonb_build_object('ok',true,'state','BUSY');
 end if;
 -- Reuse the existing lease/heartbeat expiry rules; do not infer abandonment.
 perform public.kinojo_expire_updater_lock();
 -- SQL538: Reap at most 20 abandoned detail jobs under row locks. A live owner
 -- heartbeats at each request and its claim lease is two minutes. Ten minutes
 -- provides headroom; a future provider Retry-After remains protected.
 -- Fail closed: keep all collected details/counters, never infer success from
 -- phase=COMPLETE, and fence late workers through the existing status check.
 with abandoned as materialized (
  select j.id from public.character_detail_refresh_jobs j
  where j.status in ('queued','running','waiting','processing')
    and greatest(j.created_at,j.updated_at,j.last_heartbeat_at)<now()-interval '10 minutes'
    and (j.resume_at is null or j.resume_at<now()-interval '2 minutes')
  order by j.updated_at,j.id limit 20 for update skip locked
 )
 update public.character_detail_refresh_jobs j
 set status='failed',phase='COMPLETE',worker_id=null,resume_at=null,
     completed_at=clock_timestamp(),cooldown_until=clock_timestamp()+interval '30 minutes',
     last_error_code='DETAIL_HEARTBEAT_EXPIRED',
     last_error_message='상세조회 작업의 응답이 중단되어 종료했습니다. 저장된 상세정보는 유지됩니다.',
     current_category='complete',current_label='상세정보 갱신 중단 · 다시 갱신 가능',
     summary=coalesce(j.summary,'{}'::jsonb)||jsonb_build_object('recoveryCode','DETAIL_HEARTBEAT_EXPIRED','previousPhase',j.phase,'recoveredAt',clock_timestamp()),
     updated_at=clock_timestamp()
 from abandoned a where j.id=a.id;

 select * into s from private.character_snapshot_dispatch where singleton;
 if not s.enabled then return jsonb_build_object('ok',true,'state','DISABLED'); end if;
 if s.retry_at>now() then return jsonb_build_object('ok',true,'state','RETRY_WAIT'); end if;
 -- Lease and heartbeat recovery above must run even with no queue.
 if not exists(select from private.character_snapshot_requests where completed_at is null)
 then return jsonb_build_object('ok',true,'state','IDLE');end if;
 -- Never publish across an unfinished character refresh or detail refresh.
 if exists(select 1 from public.updater_sessions where status in ('starting','running','paused'))
 or exists(select 1 from public.character_detail_refresh_jobs where status in ('queued','running','waiting','processing')) then
  return jsonb_build_object('ok',true,'state','WAIT_REFRESH');
 end if;
 -- A merged build must also respect the newest included refresh's 30-minute delay.
 select max(id),max(due_at) into newest,earliest from private.character_snapshot_requests where completed_at is null;
 if newest is null then return jsonb_build_object('ok',true,'state','IDLE'); end if;
 if earliest>now() then return jsonb_build_object('ok',true,'state','WAIT_30_MINUTES','dueAt',earliest); end if;
 if s.candidate_id is not null and (s.request_cutoff is distinct from newest or s.candidate_generation is distinct from s.generation) then
  -- Only discard our own unpublished candidate; other callers' candidates are untouched.
  update private.kinojo_ranking_snapshots_v390 set status='FAILED',updated_at=now(),last_error_code='NEW_REFRESH_GENERATION'
  where snapshot_id=s.candidate_id and source_session_id='deferred:'||s.request_cutoff::text and status in ('BUILDING','READY');
  s.candidate_id:=null; s.attempts:=0;
 end if;
 if s.candidate_id is null then
  if exists(select 1 from private.kinojo_ranking_snapshots_v390 where status in ('BUILDING','READY')) then
   return jsonb_build_object('ok',true,'state','OTHER_SNAPSHOT_BUSY');
  end if;
  s.request_cutoff:=newest;
  s.candidate_generation:=s.generation;
  s.candidate_id:=private.kinojo_ranking_snapshot_begin_v390('deferred:'||newest::text);
 end if;
 select status,next_scope,source_session_id into candidate_status,next_scope_value,source_name
 from private.kinojo_ranking_snapshots_v390 where snapshot_id=s.candidate_id;
 if source_name is distinct from 'deferred:'||s.request_cutoff::text then
  return jsonb_build_object('ok',false,'state','CANDIDATE_OWNER_MISMATCH');
 end if;
 begin
  if candidate_status='BUILDING' and next_scope_value<4 then
   action_name:='BUILD_RANKING_AND_HOF';
   result:=private.kinojo_ranking_snapshot_build_step_v390(s.candidate_id);
  elsif candidate_status='BUILDING' and next_scope_value=4 then
   action_name:='VERIFY'; result:=private.kinojo_ranking_snapshot_validate_v390(s.candidate_id);
  elsif candidate_status='READY' then
   -- A concurrent start/status commit either precedes this lock (and is seen below)
   -- or waits until publication finishes. No scope build holds this row lock.
   perform 1 from private.character_snapshot_dispatch where singleton for update;
   if exists(select 1 from private.character_snapshot_dispatch where singleton and generation is distinct from s.candidate_generation)
   or exists(select 1 from public.updater_sessions where status in ('starting','running','paused'))
   or exists(select 1 from public.character_detail_refresh_jobs where status in ('queued','running','waiting','processing')) then
    return jsonb_build_object('ok',true,'state','REFRESH_GENERATION_CHANGED');
   end if;
   action_name:='PUBLISH'; result:=private.kinojo_ranking_snapshot_publish_v390(s.candidate_id);
  elsif candidate_status='PUBLISHED' then
   action_name:='PUBLISH'; result:=jsonb_build_object('ok',true,'alreadyPublished',true);
  else result:=jsonb_build_object('ok',false,'code','CANDIDATE_STATE_INVALID');
  end if;
 exception when query_canceled then result:=jsonb_build_object('ok',false,'code','SNAPSHOT_TIMEOUT');
 when others then result:=jsonb_build_object('ok',false,'code',sqlstate,'message',left(sqlerrm,500));
 end;
 if coalesce((result->>'ok')::boolean,false) then
  s.retry_at:=null;
  if action_name='PUBLISH' then
   s.attempts:=0;
   update private.character_snapshot_requests set completed_at=now(),snapshot_id=s.candidate_id
   where completed_at is null and id<=s.request_cutoff;
   s.candidate_id:=null;
  end if;
 else
  s.attempts:=s.attempts+1;s.retry_at:=now()+interval '5 minutes';
  update private.kinojo_ranking_snapshots_v390 set status='FAILED',updated_at=now(),last_error_code='DEFERRED_BUILD_FAILED'
  where snapshot_id=s.candidate_id and source_session_id='deferred:'||s.request_cutoff::text and status in ('BUILDING','READY');
  s.candidate_id:=null;
  if s.attempts>=3 then s.enabled:=false;end if;
 end if;
 update private.character_snapshot_dispatch set candidate_id=s.candidate_id,request_cutoff=s.request_cutoff,candidate_generation=s.candidate_generation,
 attempts=s.attempts,retry_at=s.retry_at,enabled=s.enabled,last_result=result||jsonb_build_object('action',action_name),updated_at=now()
 where singleton;
 return result||jsonb_build_object('action',action_name,'attempts',s.attempts,'enabled',s.enabled);
end $function$
;

CREATE OR REPLACE FUNCTION private.kinojo_storage_compact_v549(p_dry_run boolean DEFAULT true, p_limit integer DEFAULT 50, p_expected jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
 SET statement_timeout TO '15s'
 SET lock_timeout TO '500ms'
 SET "TimeZone" TO 'UTC'
AS $function$
DECLARE v_kind text;v_row record;v_ids bigint[];v_count int;v_counts jsonb:='{}';v_control private.kinojo_storage_budget_control_v549%rowtype;v_protected jsonb;
BEGIN
 SELECT * INTO STRICT v_control FROM private.kinojo_storage_budget_control_v549 WHERE singleton;
 IF coalesce(p_dry_run,true)=false AND (NOT v_control.enabled OR v_control.backup_verified_at IS NULL)
 THEN RETURN jsonb_build_object('ok',false,'code','VERIFIED_EXTERNAL_BACKUP_REQUIRED');END IF;
 IF NOT pg_try_advisory_xact_lock(501,501) THEN RETURN jsonb_build_object('ok',true,'busy',true);END IF;
 -- Negative-only preflight. A positive hit always enters the original locked
 -- selection and both protected digests. Never trust the unlocked row for a write.
 IF p_expected IS NULL AND p_dry_run IS FALSE THEN
   FOREACH v_kind IN ARRAY ARRAY['runtime','snapshot','review','master','evidence'] LOOP
     IF EXISTS(select 1 from private.kinojo_storage_candidates_v549(v_kind,
        coalesce((v_control.initial_highwater->>v_kind)::bigint,0),1)) THEN EXIT; END IF;
     v_counts:=v_counts||jsonb_build_object(v_kind,jsonb_build_object('changed',0,'candidates',0));
   END LOOP;
   IF v_counts ? 'evidence' THEN
     UPDATE private.kinojo_storage_budget_control_v549 SET last_checked_at=clock_timestamp(),
      last_database_bytes=pg_database_size(current_database()),last_compaction=v_counts WHERE singleton;
     RETURN jsonb_build_object('ok',true,'dryRun',false,'counts',v_counts,'databaseBytes',pg_database_size(current_database()),'targetBytes',v_control.target_bytes);
   END IF;
   v_counts:='{}';
 END IF;
 BEGIN
 LOCK TABLE public.lookup_snapshots,public.extension_character_payloads,public.growth_reviews,
   public.master_sync_events,public.updater_runtime_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;
 LOCK TABLE public.character_master,public.character_stat_sources,public.character_skill_current_state,
   public.updater_sessions,public.updater_runtime_jobs,public.lookup_batches,public.ranking_entries,
   public.lookup_session_targets,public.character_history,private.character_growth_rollups IN SHARE MODE NOWAIT;
 EXCEPTION WHEN lock_not_available THEN RETURN jsonb_build_object('ok',true,'busy',true);END;
 v_protected:=private.kinojo_storage_protected_digest_v549();
 FOREACH v_kind IN ARRAY ARRAY['snapshot','review','master','runtime','evidence'] LOOP
  SELECT coalesce(array_agg(c.id),'{}'::bigint[]) INTO v_ids
  FROM private.kinojo_storage_candidates_v549(v_kind,
   CASE WHEN NOT coalesce(p_dry_run,true) AND p_expected IS NULL
    THEN coalesce((v_control.initial_highwater->>v_kind)::bigint,0) ELSE 0 END,
   least(500,greatest(1,coalesce(p_limit,50)))) c
  WHERE (coalesce(p_dry_run,true)
    OR (c.id>coalesce((v_control.initial_highwater->>v_kind)::bigint,0))
    OR (p_expected->v_kind->>c.id::text=c.row_hash))
  AND (coalesce(p_dry_run,true) OR v_kind<>'snapshot' OR NOT EXISTS(
   SELECT 1 FROM public.lookup_snapshots s JOIN public.extension_character_payloads p
    ON p.source_snapshot_id=s.id OR (p.source_snapshot_id IS NULL AND p.session_id=s.session_id
     AND coalesce(p.server_id,2002)=coalesce(s.server_id,2002)
     AND public.kinojo_normalize_character_name(p.character_name)=public.kinojo_normalize_character_name(s.character_name))
   WHERE s.id=c.id AND p.master_sync_status='synced' AND p.retained_diagnosis_v512 IS NULL
    AND p.id<=coalesce((v_control.initial_highwater->>'evidence')::bigint,0)
    AND coalesce(p_expected->'evidence'->>p.id::text,'')<>md5(to_jsonb(p)::text)
  ));
  v_count:=0;
  IF NOT coalesce(p_dry_run,true) THEN
   IF v_kind='snapshot' THEN
    FOR v_row IN SELECT s.* FROM public.lookup_snapshots s WHERE s.id=ANY(v_ids) ORDER BY s.id LOOP
     UPDATE public.extension_character_payloads p SET retained_diagnosis_v512=private.kinojo_payload_diagnosis_summary_v512(p.id)
      WHERE (p.source_snapshot_id=v_row.id OR (p.source_snapshot_id IS NULL AND p.session_id=v_row.session_id
       AND coalesce(p.server_id,2002)=coalesce(v_row.server_id,2002)
       AND public.kinojo_normalize_character_name(p.character_name)=public.kinojo_normalize_character_name(v_row.character_name)))
       AND p.master_sync_status='synced' AND p.retained_diagnosis_v512 IS NULL;
     UPDATE public.lookup_snapshots s SET raw_payload=private.kinojo_snapshot_raw_summary_v514(s.raw_payload) WHERE s.id=v_row.id;
     v_count:=v_count+1;
    END LOOP;
   ELSIF v_kind='review' THEN
    UPDATE public.growth_reviews r SET raw_current=private.kinojo_storage_review_summary_v549(r.raw_current),
     raw_previous=private.kinojo_storage_review_summary_v549(r.raw_previous) WHERE r.id=ANY(v_ids);
    GET DIAGNOSTICS v_count=ROW_COUNT;
   ELSIF v_kind='master' THEN
    DELETE FROM public.master_sync_events m WHERE m.id=ANY(v_ids);GET DIAGNOSTICS v_count=ROW_COUNT;
   ELSIF v_kind='runtime' THEN
    UPDATE public.updater_runtime_events e SET payload=private.kinojo_storage_runtime_summary_v549(e.payload)
     WHERE e.id=ANY(v_ids);GET DIAGNOSTICS v_count=ROW_COUNT;
   ELSIF v_kind='evidence' THEN
    UPDATE public.extension_character_payloads p SET gear_evidence=private.kinojo_payload_evidence_v509(p.gear_evidence)
     WHERE p.id=ANY(v_ids);GET DIAGNOSTICS v_count=ROW_COUNT;
   END IF;
  END IF;
  v_counts:=v_counts||jsonb_build_object(v_kind,jsonb_build_object('candidates',cardinality(v_ids),'changed',v_count));
 END LOOP;
 IF v_protected IS DISTINCT FROM private.kinojo_storage_protected_digest_v549()
 THEN RAISE EXCEPTION 'STORAGE_PROTECTED_STATE_CHANGED';END IF;
 IF NOT coalesce(p_dry_run,true) THEN
  UPDATE private.kinojo_storage_budget_control_v549 SET last_checked_at=clock_timestamp(),
   last_database_bytes=pg_database_size(current_database()),last_compaction=v_counts WHERE singleton;
 END IF;
 RETURN jsonb_build_object('ok',true,'dryRun',coalesce(p_dry_run,true),'counts',v_counts,'databaseBytes',pg_database_size(current_database()),'targetBytes',v_control.target_bytes);
END
$function$
;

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
end $function$
;

create index kj_stat_source_snapshot_ref on public.character_stat_sources(snapshot_id);
