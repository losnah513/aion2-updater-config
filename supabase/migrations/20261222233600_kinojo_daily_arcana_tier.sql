alter table private.kinojo_cleanup_check add column ranking_bytes bigint;
-- KST 03:00–03:58. Use current guarded selectors. Each tick has a separate transaction.
create table private.kj_daily_results (
 task text not null, slot int not null, ran timestamptz not null, state text not null,
 changed int not null, primary key(task,slot)
);
alter table private.kj_daily_results enable row level security;
revoke all on private.kj_daily_results from public,anon,authenticated;
create function private.kj_daily_retention(k text) returns jsonb
language plpgsql set search_path=pg_catalog set lock_timeout='500ms' as $$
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
 insert into private.kj_daily_results values(k,extract(minute from statement_timestamp())::int,now(),st,n)
 on conflict(task,slot) do update set ran=excluded.ran,state=excluded.state,changed=excluded.changed;
 return jsonb_build_object('state',st,'changed',n);
end $$;
revoke all on function private.kj_daily_retention(text) from public,anon,authenticated;
do $$
declare r record;
begin
 for r in select * from (values
 ('kinojo-snapshot-raw-retention-v501','0,4,8,12,16,20,24,28,32,36,40,44,48,52,56','compact'),
 ('kinojo-diagnostic-retention','2,10,18,26,34,42,50,58','diagnostic'),
 ('kinojo-payload-post-detail-cleanup-v515','5,13,21,29,37,45,53','payload'),
 ('kinojo-phrase-retention','3,43','phrase'),
 ('kinojo-detail-retention','15,47','detail'),
 ('kinojo-session-retention','7,55','session')
 ) t(name,mins,kind)
 loop
 perform cron.schedule(r.name,r.mins||' 18 * * *',format('set statement_timeout=''25s''; select private.kj_daily_retention(%L);',r.kind));
 end loop;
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
 select count(*) n from cron.job_run_details where end_time<now()-interval '7 days'
)
select format('최근 7일 정리·점검 실패 %s회 (시간 초과 %s회) · 7일 경과 실행 로그 %s건 대기 · 매일 2시간 간격 정리. ',f.n,f.t,e.n)
|| (select format('최근 24시간 일일 정리 %s건 처리 · 잠금/작업 중 보류 %s회 · ',coalesce(sum(changed),0),count(*) filter(where state='BUSY')) from private.kj_daily_results where ran>now()-interval '24 hours')
||coalesce((select format('%s 점검 · %sMB · 공간 회수 %s · 정리 후보 %s',
 to_char(c.checked_at at time zone 'Asia/Seoul','MM/DD HH24:MI'),round(c.bytes/1000000.0,2),
 case when c.due then '필요' else '기준 미만' end,
 coalesce((select string_agg(key||' '||value||case when value::int>=50 then '건 이상' else '건' end,', ' order by key)
 from jsonb_each_text(c.pending) where value::int>0),'없음')) from private.kinojo_cleanup_check c),'수요일 08:10 점검 예정') || coalesce((select format(' · 순위 상세 %sMB',round(ranking_bytes/1000000.0,2)) from private.kinojo_cleanup_check where ranking_bytes is not null),'')
from failures f cross join expired e
$function$

;

CREATE OR REPLACE FUNCTION private.kinojo_post_cleanup_check()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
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
 insert into private.kinojo_cleanup_check(singleton,checked_at,bytes,due,pending) values(true,clock_timestamp(),b,d,p)
 on conflict(singleton) do update set checked_at=excluded.checked_at,bytes=excluded.bytes,due=excluded.due,pending=excluded.pending;
 update private.kinojo_cleanup_check set ranking_bytes=pg_total_relation_size('private.kinojo_ranking_snapshot_items_v390')+pg_total_relation_size('private.kinojo_ranking_snapshot_owner_metrics_v390')+pg_total_relation_size('private.kinojo_ranking_snapshot_scopes_v390') where singleton;
 -- Existing once-per-minute watcher owns dispatch, lease and active-work checks.
end $function$

;

-- Permanent, service-only interest by master identity. Guest searches without a master use the official id until linked.
create table private.kj_arcana_interest(
 mid bigint primary key, ck text, first_seen timestamptz not null default now(), source text not null
);
create table private.kj_arcana_pending(sid int, official text, primary key(sid,official));
alter table private.kj_arcana_interest enable row level security;
alter table private.kj_arcana_pending enable row level security;
revoke all on private.kj_arcana_interest, private.kj_arcana_pending from public,anon,authenticated;
insert into private.kj_arcana_interest(mid,ck,source)
select m.id,m.char_key::text,case when j then 'job' when p then 'power' else 'guest' end
from public.character_master m cross join lateral (
select exists(select from public.character_detail_refresh_jobs j where j.character_master_id=m.id and j.arcana_only and j.status='completed') j,
exists(select from private.arcana_power_snapshot a where a.master_id=m.id and a.character_key=m.char_key::text) p,
exists(select from private.arcana_guest g where g.server_id=m.server_id and g.name=lower(m.character_name) and g.state='completed' and g.snapshot#>>'{profile,characterName}'=m.character_name and g.snapshot#>>'{profile,serverId}'=m.server_id::text and jsonb_typeof(g.snapshot->'skillSources')='object') g
) f where j or p or g;
create function private.kj_arcana_completed() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 insert into private.kj_arcana_interest(mid,ck,source) select id,char_key::text,'job' from public.character_master where id=new.character_master_id and server_id=new.server_id
 on conflict(mid) do update set ck=excluded.ck where kj_arcana_interest.ck is distinct from excluded.ck;
 return new;
end $$;
revoke all on function private.kj_arcana_completed() from public,anon,authenticated;
create trigger kj_arcana_completed after insert or update of status on public.character_detail_refresh_jobs for each row when(new.status='completed' and new.arcana_only) execute function private.kj_arcana_completed();

create function public.kj_arcana_tier(p_sid int,p_name text,p_key text,p_official text,p_mark bigint default null)
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare m public.character_master%rowtype; pending boolean;
begin
 if p_sid is null or nullif(p_name,'') is null then return 0;end if;
 if p_mark=0 and nullif(p_official,'') is not null then
  insert into private.kj_arcana_pending values(p_sid,p_official) on conflict do nothing;
  return 0;
 end if;
 select * into m from public.character_master where server_id=p_sid and character_name=p_name and is_active and not lookup_excluded and not visibility_excluded
 and (p_mark is null or id=p_mark) and (nullif(p_key,'') is null or char_key is null or char_key::text=p_key);
 if not found then return 0;end if;
 pending:=exists(select from private.kj_arcana_pending where sid=p_sid and official=p_official);
 if p_mark=m.id or pending then
  insert into private.kj_arcana_interest(mid,ck,source) values(m.id,m.char_key::text,'lookup')
  on conflict(mid) do update set ck=excluded.ck where kj_arcana_interest.ck is distinct from excluded.ck;
  if pending then delete from private.kj_arcana_pending where sid=p_sid and official=p_official;end if;
 end if;
 if exists(select from private.kj_arcana_interest i where i.mid=m.id and (i.ck is null or i.ck=m.char_key::text)) then return m.id;end if;
 return 0;
end $$;
revoke all on function public.kj_arcana_tier(int,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.kj_arcana_tier(int,text,text,text,bigint) to service_role;

-- Parser already consumed profileHtml. Keep combat/review, roster, title, pet and skill projections.
create function private.kj_basic_snapshot(j jsonb) returns jsonb language sql immutable set search_path=pg_catalog as $$
 select case when jsonb_typeof(j#>'{officialRaw,info,profile}')='object'
 and jsonb_typeof(j#>'{officialRaw,equipment,equipment,equipmentList}')='array'
 and length(j->>'profileHtml')>0 then
 jsonb_set(j,'{officialRaw}',jsonb_build_object('tier','basic',
 'info',(j#>'{officialRaw,info}')-array['ranking','daevanion'],
 'equipment',(j#>'{officialRaw,equipment}')-'equipment'))
 else j end
$$;
revoke all on function private.kj_basic_snapshot(jsonb) from public,anon,authenticated;
create function private.kj_select_snapshot() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.status='OK' and new.raw_payload ? 'officialRaw' and not exists(
 select from public.character_master m join private.kj_arcana_interest a on a.mid=m.id
 where m.is_active and (m.char_key::text=new.raw_payload->>'charKey' or
 (m.server_id=new.server_id and m.character_name=new.character_name))) then
 new.raw_payload:=private.kj_basic_snapshot(new.raw_payload);
 end if;
 return new;
end $$;
revoke all on function private.kj_select_snapshot() from public,anon,authenticated;
create trigger kj_basic_before before insert on public.lookup_snapshots for each row execute function private.kj_select_snapshot();
