-- Preserve the existing retention guards, backup checks and digest checks.
-- pg_cron runs in GMT. 12 batches/day, up to 24,000 expired runs/day.
do $$
declare h bigint; s bigint;
begin
 if md5(pg_get_functiondef('public.kinojo_admin_server_routines_v533(text)'::regprocedure)) <> '5dd4273443630c9d83e4c4158899876b' then
   raise exception 'Rebase routine dashboard before deploying';
 end if;
 select jobid into strict h from cron.job where jobname='kinojo-cron-run-history-retention-v520' and active;
 select jobid into strict s from cron.job where jobname='kinojo-snapshot-raw-retention-v501' and active;
 perform cron.alter_job(h,schedule:='6 0,2,4,6,8,10,12,14,16,18,20,22 * * *');
 perform cron.alter_job(s,command:=$job$set statement_timeout='25s'; select private.kinojo_storage_compact_v549(false,50,NULL);$job$);
 -- Separate transaction. Keep 27 runs x 25 records per diagnostic function.
 perform cron.schedule('kinojo-diagnostic-retention','6,12,18,24,30,36,42,48,54 20,21,22 * * 2',
 $job$set statement_timeout='20s'; select private.kinojo_snapshot_diagnostic_cleanup_v508(false,25), private.kinojo_payload_evidence_cleanup_v509(false,25);$job$);
end $$;

-- One row only. No personal data or raw cron messages.
create table private.kinojo_cleanup_check (
 singleton boolean primary key check(singleton),
 checked_at timestamptz not null, bytes bigint not null,
 due boolean not null, pending jsonb not null
);
revoke all on private.kinojo_cleanup_check from public,anon,authenticated;
alter table private.kinojo_cleanup_check enable row level security;

create function private.kinojo_post_cleanup_check() returns void
language plpgsql set search_path=pg_catalog as $$
declare b bigint; d boolean; p jsonb;
begin
 select jsonb_build_object(
 '진단',(select count(*) from private.kinojo_snapshot_diagnostic_candidates_v508(0,50)),
 '장비 근거',(select count(*) from private.kinojo_payload_evidence_candidates_v509(0,50)),
 '대체 원본',(select count(*) from private.kinojo_superseded_snapshot_candidates_v512(0,50)),
 '조회 원본',(select count(*) from private.kinojo_snapshot_raw_candidates_v514(0,50)),
 '수집 자료',(select count(*) from private.kinojo_payload_seven_day_candidates_v515(0,50)),
 '접수 기록',(select count(*) from private.kinojo_intake_event_candidates_v516(0,50)),
 '성장 평가',(select count(*) from private.kinojo_storage_candidates_v549('review',
  (select coalesce((initial_highwater->>'review')::bigint,0) from private.kinojo_storage_budget_control_v549 where singleton),50)),
 '동기화 기록',(select count(*) from private.kinojo_storage_candidates_v549('master',
  (select coalesce((initial_highwater->>'master')::bigint,0) from private.kinojo_storage_budget_control_v549 where singleton),50)),
 '실행 이벤트',(select count(*) from private.kinojo_storage_candidates_v549('runtime',
  (select coalesce((initial_highwater->>'runtime')::bigint,0) from private.kinojo_storage_budget_control_v549 where singleton),50))
 ) into p;
 b:=pg_database_size(current_database());
 select private.kinojo_storage_reclaim_due_v553(b,reclaim_latched) into strict d from private.kinojo_storage_budget_control_v549 where singleton;
 insert into private.kinojo_cleanup_check values(true,clock_timestamp(),b,d,p)
 on conflict(singleton) do update set checked_at=excluded.checked_at,bytes=excluded.bytes,due=excluded.due,pending=excluded.pending;
 -- Existing once-per-minute watcher owns dispatch, lease and active-work checks.
end $$;
revoke all on function private.kinojo_post_cleanup_check() from public,anon,authenticated;
select cron.schedule('kinojo-post-cleanup-check','10 23 * * 2',$job$set statement_timeout='60s'; select private.kinojo_post_cleanup_check();$job$);

create function private.kinojo_cleanup_note() returns text
language sql stable set search_path=pg_catalog as $$
with failures as (
 select count(*) n,count(*) filter(where r.return_message like '%statement timeout%') t
 from cron.job_run_details r join cron.job j on j.jobid=r.jobid
 where r.start_time>=now()-interval '7 days' and r.status='failed'
 and j.jobname like 'kinojo-%' and j.jobname ~ '(cleanup|retention|seven-day-summary|storage-capacity-watch)'
), expired as (
 select count(*) n from cron.job_run_details where end_time<now()-interval '7 days'
)
select format('최근 7일 정리·점검 실패 %s회 (시간 초과 %s회) · 7일 경과 실행 로그 %s건 대기 · 매일 2시간 간격 정리. ',f.n,f.t,e.n)
||coalesce((select format('%s 점검 · %sMB · 공간 회수 %s · 정리 후보 %s',
 to_char(c.checked_at at time zone 'Asia/Seoul','MM/DD HH24:MI'),round(c.bytes/1000000.0,2),
 case when c.due then '필요' else '기준 미만' end,
 coalesce((select string_agg(key||' '||value||case when value::int>=50 then '건 이상' else '건' end,', ' order by key)
 from jsonb_each_text(c.pending) where value::int>0),'없음')) from private.kinojo_cleanup_check c),'수요일 08:10 점검 예정')
from failures f cross join expired e
$$;
revoke all on function private.kinojo_cleanup_note() from public,anon,authenticated;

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
  with recent as materialized (
    select r.jobid,r.runid,r.status,r.start_time,r.end_time
      from cron.job_run_details r where r.start_time>=v_now-interval '7 days'
  ), latest as (
    select distinct on(r.jobid) r.* from recent r order by r.jobid,r.runid desc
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
