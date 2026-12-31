-- Apply transactionally. Existing function identities, grants and owner roles are preserved.
set local lock_timeout='1s';
do $guard$
begin
  if to_regprocedure('private.kinojo_queue_summary_rate_trigger_v422()') is null then raise exception 'Missing kinojo_queue_summary_rate_trigger_v422';end if;
  if to_regprocedure('private.kinojo_admin_server_queue_status_cached_v422(bigint,integer,text)') is null then raise exception 'Missing kinojo_admin_server_queue_status_cached_v422';end if;
  if to_regprocedure('public.kinojo_sync_character_legion_from_snapshot_v296()') is null then raise exception 'Missing kinojo_sync_character_legion_from_snapshot_v296';end if;
  if to_regprocedure('public.kinojo_sanctuary_management_notification_summary_v437(text)') is null then raise exception 'Missing kinojo_sanctuary_management_notification_summary_v437';end if;
  if to_regprocedure('private.kj_retry_power_gaps()') is null then raise exception 'Missing kj_retry_power_gaps';end if;
end;
$guard$;

CREATE OR REPLACE FUNCTION private.kinojo_queue_summary_rate_trigger_v422()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session_id text;
  v_gate jsonb;
begin
  select l.session_id into v_session_id
  from public.updater_lock_state l
  where l.id = 'global'
    and coalesce(l.is_locked, false) is true;

  if coalesce(v_session_id,'') = '' or new.provider is distinct from 'plaync' then
    return new;
  end if;

  -- Only the display projection is optional. The provider reservation and
  -- any 429 pause are already written by the parent statement.
  v_gate := jsonb_build_object(
        'rateLimited', coalesce(new.paused_until > statement_timestamp(),false),
        'waitMs', case when new.paused_until > statement_timestamp() then
          greatest(1,ceil(extract(epoch from (new.paused_until-statement_timestamp()))*1000)::integer)
          else 0 end,
        'pausedUntil', new.paused_until, 'lastHttpStatus', new.last_http_status,
        'retryAfterSeconds', new.last_retry_after_seconds, 'consecutive429', new.consecutive_429,
        'source', new.last_source
      );
  if exists (select 1 from public.updater_session_progress_current p
             where p.session_id=v_session_id and p.plaync_rate_gate=v_gate) then
    return new;
  end if;
  begin
    -- Never queue behind progress/target writers while holding the rate row.
    perform 1 from public.updater_session_progress_current p
      where p.session_id=v_session_id for no key update skip locked;
    if found then
      update public.updater_session_progress_current
      set plaync_rate_gate=v_gate, updated_at=statement_timestamp()
      where session_id=v_session_id and plaync_rate_gate is distinct from v_gate;
    elsif not exists (select 1 from public.updater_session_progress_current p
                      where p.session_id=v_session_id) then
      -- Preserve initialization when the session has no summary yet.
      perform private.kinojo_queue_summary_refresh_core_v422(v_session_id);
    end if;
  exception when lock_not_available then
    -- Concurrent initialization. The live reader below covers the gap.
    raise log 'KINOJO rate projection deferred (55P03)';
  end;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.kinojo_admin_server_queue_status_cached_v422(p_member_id bigint, p_level integer, p_session_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '1s'
 SET lock_timeout TO '250ms'
AS $function$
declare
  v_session_id text := nullif(trim(coalesce(p_session_id, '')), '');
  v_row public.updater_session_progress_current%rowtype;
  v_owned boolean := false;
  v_active boolean := false;
  v_timeout_expired boolean := false;
  v_handoff jsonb := '{}'::jsonb;
  v_handoff_stale boolean := false;
  v_handoff_heartbeat timestamp with time zone;
  v_message text := '';
  v_phases jsonb;
  v_progress jsonb;
begin
  if v_session_id is null then
    select c.session_id into v_session_id
    from public.updater_session_progress_current c
    where c.active is true
    order by c.started_at desc nulls last, c.session_id desc
    limit 1;
  end if;

  if v_session_id is null then
    select c.session_id into v_session_id
    from public.updater_session_progress_current c
    where c.requested_by_member_id = p_member_id
    order by c.started_at desc nulls last, c.session_id desc
    limit 1;
  end if;

  if v_session_id is null then
    return jsonb_build_object(
      'ok', true,
      'active', false,
      'canControl', coalesce(p_level, 0) >= 4,
      'databaseContract', '422',
      'progressContract', 'server-worker-seven-phase-v3-materialized',
      'message', '조회 작업 기록이 없습니다.'
    );
  end if;

  select * into v_row
  from public.updater_session_progress_current c
  where c.session_id = v_session_id;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'active', false,
      'sessionId', v_session_id,
      'databaseContract', '422',
      'progressContract', 'server-worker-seven-phase-v3-materialized',
      'message', '조회 세션 기록을 찾지 못했습니다.'
    );
  end if;

  v_owned := coalesce(v_row.requested_by_member_id, -1) = coalesce(p_member_id, -2);
  v_timeout_expired := v_row.batch_expires_at is not null
    and v_row.batch_expires_at <= statement_timestamp()
    and (v_row.worker_lease_until is null or v_row.worker_lease_until <= statement_timestamp());
  v_active := v_row.active
    and not v_timeout_expired
    and v_row.session_status in ('starting', 'running', 'paused')
    and v_row.job_status in ('starting', 'running', 'paused')
    and v_row.batch_status in ('starting', 'running', 'paused');

  v_handoff := coalesce(v_row.handoff, '{}'::jsonb);
  begin
    v_handoff_heartbeat := nullif(v_handoff->>'heartbeatAt', '')::timestamp with time zone;
  exception when invalid_text_representation or datetime_field_overflow then
    v_handoff_heartbeat := null;
  end;
  v_handoff_stale := coalesce(v_handoff->>'safety', '') = 'safe'
    and v_active
    and (v_handoff_heartbeat is null or v_handoff_heartbeat < statement_timestamp() - interval '8 minutes');

  if v_handoff_stale then
    v_handoff := v_handoff || jsonb_build_object(
      'state', 'attention',
      'safety', 'attention',
      'message', '서버 Heartbeat가 지연되고 있습니다. 페이지를 유지하고 상태를 확인해 주세요.',
      'stale', true
    );
  elsif v_timeout_expired or v_row.session_status = 'expired' or v_row.batch_status = 'expired' then
    v_handoff := v_handoff || jsonb_build_object(
      'state', 'not_started',
      'safety', 'idle',
      'message', '이전 조회 세션의 Server 유효시간이 만료되었습니다. 새 조회를 시작할 수 있습니다.',
      'stale', v_timeout_expired
    );
  end if;

  v_message := coalesce(
    nullif(v_row.session_payload->>'message', ''),
    nullif(v_row.job_payload->>'message', ''),
    nullif(v_handoff->>'message', ''),
    ''
  );

  v_phases := v_row.phases;
  v_progress := v_row.progress_payload;
  if v_row.phase_details_v521 is not null then
    v_phases := private.kinojo_queue_phase_restore_v521(v_row.phases, v_row.phase_details_v521);
    v_progress := v_progress || jsonb_build_object('phases', v_phases);
  end if;

  return jsonb_build_object(
    'ok', true,
    'active', v_active,
    'sessionId', v_row.session_id,
    'ownedByMe', v_owned,
    'canControl', coalesce(p_level, 0) >= 4 and (v_owned or coalesce(p_level, 0) >= 5),
    'waitingExtension', coalesce((v_row.session_payload#>>'{raw_payload,awaitingExtension}')::boolean, false),
    'extensionClaimed', coalesce((v_row.session_payload#>>'{raw_payload,extensionClaimed}')::boolean, false),
    'controlState', v_row.control_state,
    'lookupFilter', coalesce(v_row.session_payload#>'{raw_payload,lookupFilter}', '{}'::jsonb),
    'lookupFilterSummary', coalesce(v_row.session_payload#>>'{raw_payload,lookupFilterSummary}', ''),
    'queueMeta', v_row.queue_meta,
    'session', v_row.session_payload,
    'job', v_row.job_payload,
    'progress', v_progress,
    'phases', v_phases,
    'etaSeconds', v_row.eta_seconds,
    'events', '[]'::jsonb,
    'latestEvent', v_row.latest_event,
    'failurePreview', v_row.failure_preview,
    'targets', '[]'::jsonb,
    'queueTargets', '[]'::jsonb,
    'serverQueue', coalesce((v_row.session_payload#>>'{raw_payload,serverQueue}')::boolean, false),
    'lookupOnlyPhase', false,
    'worker', jsonb_build_object(
      'workerId', v_row.batch_payload->>'worker_id',
      'leaseUntil', v_row.worker_lease_until,
      'batchNo', coalesce((v_row.batch_payload->>'worker_batch_no')::integer, 0),
      'busy', nullif(v_row.batch_payload->>'worker_id', '') is not null
        and coalesce(v_row.worker_lease_until, 'epoch'::timestamp with time zone) > statement_timestamp(),
      'lastStartedAt', v_row.batch_payload->'worker_last_started_at',
      'lastFinishedAt', v_row.batch_payload->'worker_last_finished_at',
      'lastSummary', coalesce(v_row.batch_payload->'worker_last_summary', '{}'::jsonb)
    ),
    'postprocessComplete', coalesce(v_row.postprocess->>'status', '') in ('completed', 'partial_success'),
    'postprocessRetryable', coalesce(v_row.postprocess->>'status', '') = 'failed'
      and coalesce((v_row.postprocess->>'attemptCount')::integer, 0) < 3
      and coalesce(v_row.postprocess->>'stage', '') <> 'NO_SUCCESS',
    'partialSuccess', coalesce(v_row.postprocess->>'status', '') = 'partial_success',
    'postprocess', v_row.postprocess,
    'sheetDeferred', false,
    'handoff', v_handoff,
    -- Read through a skipped cache write only for the current lock owner.
    -- Historical sessions retain their own last recorded rate state.
    'playncRateGate', case when v_active then coalesce((
      select jsonb_build_object(
        'rateLimited', coalesce(r.paused_until > statement_timestamp(),false),
        'waitMs', case when r.paused_until > statement_timestamp() then
          greatest(1,ceil(extract(epoch from (r.paused_until-statement_timestamp()))*1000)::integer)
          else 0 end,
        'pausedUntil', r.paused_until, 'lastHttpStatus', r.last_http_status,
        'retryAfterSeconds', r.last_retry_after_seconds, 'consecutive429', r.consecutive_429,
        'source', r.last_source
      )
      from public.official_lookup_rate_state r
      join public.updater_lock_state l on l.id='global' and l.is_locked and l.session_id=v_session_id
      where r.provider='plaync'
    ),v_row.plaync_rate_gate) else v_row.plaync_rate_gate end,
    'queueMergeStrategy', 'global_lock_single_active',
    'officialRawReuseSeconds', 900,
    'sourceSummary', v_row.source_summary,
    'diagnosticContract', jsonb_build_object(
      'historyRpc', 'kinojo_updater_get_run_reports',
      'historyDetailRpc', 'kinojo_updater_get_run_report_detail',
      'statusDetailRpc', 'kinojo_admin_server_queue_detail_v422',
      'targetsLazy', true,
      'eventsLazy', true,
      'performanceLazy', true,
      'secretsRedactedByClient', true
    ),
    'performanceProfile', jsonb_build_object(
      'ok', false,
      'available', false,
      'lazy', true,
      'message', '성능 상세를 열면 계산합니다.'
    ),
    'databaseContract', '422',
    'performanceContract', '321-lazy',
    'progressContract', 'server-worker-seven-phase-v3-materialized',
    'executionSource', v_row.execution_source,
    'expiredByTimeout', v_timeout_expired,
    'summaryUpdatedAt', v_row.updated_at,
    'terminalAt', v_row.terminal_at,
    'message', v_message
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.kinojo_sync_character_legion_from_snapshot_v296()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_legion text;
  v_name text;
begin
  if tg_op='UPDATE' and current_setting('kinojo.pack_history',true)='yes' and
      (new.raw_payload#>'{officialRaw,equipment,equipment}') ? '_kjRef' and
      private.kj_expand(new.id,new.raw_payload)=old.raw_payload and
      (to_jsonb(new)-'raw_payload')=(to_jsonb(old)-'raw_payload') then return new;end if;
   -- Historical raw removal must not replay current-state observations.
  if tg_op='UPDATE' and new.retained_parser_stats_v504 is not null
     and (old.retained_parser_stats_v504 is null or new.raw_payload is not distinct from old.raw_payload)
     and (to_jsonb(new)-array['raw_payload','retained_parser_stats_v504'])=(to_jsonb(old)-array['raw_payload','retained_parser_stats_v504']) then
    return new;
  end if;

  -- Raw retention must not replay historical skill/legion writes into current state.
  if tg_op='UPDATE' and old.raw_payload ? 'officialRaw'
     and not coalesce(new.raw_payload ? 'officialRaw',false)
     and (to_jsonb(new)-'raw_payload')=(to_jsonb(old)-'raw_payload') then
    return new;
  end if;
  if coalesce(new.status, 'OK') <> 'OK' then
    return new;
  end if;

  v_legion := public.kinojo_extract_legion_name(new.raw_payload);
  if v_legion is null then
    return new;
  end if;

  -- Normalize the incoming name once. Keep a direct server equality for
  -- the existing (server_id, normalized name) index even on generic plans.
  v_name := public.kinojo_normalize_character_name(new.character_name);
  if new.server_id is not null then
    update public.character_master cm
    set legion_name = v_legion,
        legion_updated_at = coalesce(new.created_at, now()),
        legion_source_snapshot_id = new.id
    where cm.server_id = new.server_id
      and public.kinojo_normalize_character_name(cm.character_name)
        = v_name
      and (cm.legion_source_snapshot_id is null or cm.legion_source_snapshot_id <= new.id);
  else
    update public.character_master cm
    set legion_name = v_legion,
        legion_updated_at = coalesce(new.created_at, now()),
        legion_source_snapshot_id = new.id
    where cm.server_id is not null
      and public.kinojo_normalize_character_name(cm.character_name)
        = v_name
      and (cm.legion_source_snapshot_id is null or cm.legion_source_snapshot_id <= new.id);
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.kinojo_sanctuary_management_notification_summary_v437(p_credential text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare v_actor jsonb; v_actor_id bigint; v_team record; v_force record; v_characters jsonb; v_forces jsonb; v_groups jsonb:='[]'::jsonb;
begin
  v_actor:=private.kinojo_sm_actor_v412(p_credential);v_actor_id:=nullif(v_actor->>'memberId','')::bigint;
  for v_team in
    select t.*,r.starts_on,r.starts_at,r.duration_minutes,r.schedule_kind,r.weekdays,s.code sanctuary_code,s.name sanctuary_name
      from private.sanctuary_management_teams_v412 t
      join private.sanctuary_management_schedule_rules_v412 r on r.team_id=t.team_id and r.status='ACTIVE'
      join public.sanctuary_master s on s.id=t.sanctuary_id
     where t.team_mode='PARTICIPATION' and t.status in ('ACTIVE','FULL')
     order by t.created_at,t.team_id
  loop
    v_characters:=null;
    v_forces:='[]'::jsonb;
    for v_force in
      select f.force_id,f.force_no,10-count(s.character_id)::integer open_slots
        from private.sanctuary_management_forces_v412 f
        join private.sanctuary_management_slots_v412 s on s.force_id=f.force_id
       where f.team_id=v_team.team_id and f.status='OPEN'
       group by f.force_id,f.force_no
      having count(s.character_id)<10
       order by f.force_no
    loop
      -- No eligible force means no need to resolve the member's alts.
      if v_characters is null then
        v_characters:=private.kinojo_sm_support_characters_v436(v_team.team_id,v_actor_id);
      end if;
      if exists(select 1 from jsonb_array_elements(coalesce(v_characters->'characters','[]'::jsonb)) c
        where coalesce(c->'availableForceIds','[]'::jsonb) @> jsonb_build_array(v_force.force_id)) then
        v_forces:=v_forces||jsonb_build_array(jsonb_build_object(
          'forceId',v_force.force_id,'forceNo',v_force.force_no,'openSlots',v_force.open_slots
        ));
      end if;
    end loop;
    if jsonb_array_length(v_forces)>0 then
      v_groups:=v_groups||jsonb_build_array(jsonb_build_object(
        'eventKey','sanctuary-recruitment-team-'||v_team.team_id,
        'teamId',v_team.team_id,'teamTitle',v_team.title,'sanctuaryId',v_team.sanctuary_id,
        'sanctuaryCode',v_team.sanctuary_code,'sanctuaryName',v_team.sanctuary_name,
        'joinPolicy',v_team.join_policy,'forces',v_forces,'eligibleCharacterCount',v_characters->'candidateCount',
        'schedule',jsonb_build_object('kind',v_team.schedule_kind,'startsOn',v_team.starts_on,'weekdays',v_team.weekdays,
          'startsAt',to_char(v_team.starts_at,'HH24:MI'),'durationMinutes',v_team.duration_minutes),
        'navigation',jsonb_build_object('path','/sanctuary-management/','teamId',v_team.team_id,'forceId',(v_forces->0->>'forceId')::bigint,'openSupport',true)
      ));
    end if;
  end loop;
  return jsonb_build_object('ok',true,'apiVersion',1.5,'schemaVersion',437,'databaseContract',437,
    'memberId',v_actor_id,'dedupePolicy','WEB_SESSION','recruitmentCount',jsonb_array_length(v_groups),'recruitmentGroups',v_groups);
end;
$function$;

CREATE OR REPLACE FUNCTION private.kj_retry_power_gaps()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare prior_id text;rid uuid;
 slot_time timestamptz:=date_trunc('minute',now())-interval '2 minutes';
 slot_local timestamp:=slot_time at time zone 'Asia/Seoul';
 dispatch_sql text;
begin
 if not pg_try_advisory_xact_lock(555,612) then return;end if;
 if not exists(select from public.kinojo_server_automation_settings where automation_key='character_refresh' and enabled and not running)
 or exists(select from public.updater_lock_state where is_locked)
 or exists(select from private.kj_retry_queue where requested>now()-interval '3 minutes')
 or exists(select from private.kj_feed f where f.id and f.enabled and private.kj_blocked(f.data,now())) then return;end if;
 -- Only the minute two minutes after the original schedule qualifies.
 -- kj_claim still enforces the same four-minute slot and single claim.
 if exists(select 1 from public.kinojo_server_automation_settings
           where automation_key='character_refresh' and schedule_kst ? to_char(slot_local,'HH24:MI'))
    and not exists(select 1 from private.kj_attempt where slot=to_char(slot_local,'YYYY-MM-DD HH24:MI')) then
   -- Require evidence that the original HTTP dispatch failed. Never copy
   -- credentials into another job, log or table. Only the scheduler owner's
   -- unchanged command for this exact slot is eligible.
   select j.command into dispatch_sql
   from cron.job j join cron.job_run_details h on h.jobid=j.jobid
   where j.active and j.username=current_user and h.username=current_user
     and j.database=current_database() and j.command=h.command
     and j.jobname in ('kinojo-character-refresh-6h-v377','kinojo-character-refresh-main2-v555','kinojo-character-refresh-alt-v555')
     and h.start_time>=slot_time and h.start_time<slot_time+interval '1 minute'
     and h.status='succeeded' and j.command like '%/functions/v1/scheduled-maintenance-control%'
     and j.command like '%''cronCharacter''%'
     and (select count(*) from net._http_response r where r.created between h.start_time and h.end_time)=1
     and exists(select 1 from net._http_response r
                where r.created between h.start_time and h.end_time
                  and (r.timed_out or r.status_code in (408,500,502,503,504)
                    or (r.status_code=402 and r.content like '%exceed_cached_egress_quota%'
                        and exists(select 1 from net._http_response ok
                                   where ok.created>r.created and ok.status_code between 200 and 299))))
   limit 1;
   if dispatch_sql is not null then
     execute dispatch_sql;
     raise log 'KINOJO scheduled dispatch retried for %',slot_local;
     return;
   end if;
 end if;
 if coalesce((public.kinojo_automation_window_v377('character_refresh')->>'manualBlocked')::boolean,true) then return;end if;
 with candidates as materialized (select b.session_id,b.started_at from public.lookup_batches b
 join private.kj_attempt a on a.session_id=b.session_id and a.retry_of is null
 join public.updater_sessions u on u.session_id=b.session_id
 where b.source='server_automation' and b.status in ('failed','expired','completed') and b.started_at>now()-interval '12 hours'
 and u.status in ('failed','expired','completed') and coalesce(u.raw_payload->>'adminControlState','running') not in ('paused','cancelled')
 and not exists(select from private.kj_attempt n where n.retry_of=b.session_id)
 and (select count(*) from private.kj_retry_queue z where z.prior=b.session_id)<2
), missing as materialized (
 select b.session_id,b.started_at,q.server_id,q.character_name from candidates b
 cross join lateral (select t.server_id,t.character_name from public.lookup_session_targets t
 where t.session_id=b.session_id and t.target_status in ('final_failed','missing','queued','claimed','lookup_done')
 and not exists(select 1 from public.extension_character_payloads p
   where p.id=t.payload_id and p.session_id=t.session_id and p.master_sync_status='synced')
 and private.kj_needs_sync(t) offset 0) q
 )
 select b.session_id into prior_id from missing b
 where exists(select from public.character_master m
 where m.server_id=b.server_id and m.character_name=b.character_name and m.is_active and not m.lookup_excluded
 and (private.kinojo_character_lookup_policy(m.id)->>'eligible')::boolean
 and public.kinojo_lookup_admin_exclusion_reason(m.server_id,m.character_name) is null)
 order by b.started_at desc limit 1;
 if prior_id is null then return;end if;
 insert into private.kj_retry_queue(prior) values(prior_id) returning request_id into rid;
 perform private.kj_dispatch('cronRetry',rid);
end $function$;
