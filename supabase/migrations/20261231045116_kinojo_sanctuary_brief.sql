set local lock_timeout='1s';
do $guard$
begin
  if md5(pg_get_functiondef('private.kinojo_sm_transition_snapshot_raw_v445(date)'::regprocedure)) <> '910bebb1b9c10ebef8396daaf3c4ad01'
     or md5(pg_get_functiondef('public.kinojo_sanctuary_management_bootstrap_v445(text)'::regprocedure)) <> '7f22ad059b991fb305db3a5f24375713' then
    raise exception 'Transition definitions changed; review before applying';
  end if;
end;
$guard$;

CREATE FUNCTION private.kinojo_sm_transition_project_v445(p_month date, p_brief boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY INVOKER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare
  v_month_start date;
  v_month_end date;
  v_range_start date;
  v_range_end date;
  v_legacy_cards jsonb;
  v_new_cards jsonb;
  v_schedule jsonb;
  v_checks jsonb;
  v_evidence jsonb;
  v_rollback jsonb;
  v_targets jsonb;
  v_scope_hash text;
  v_structural_failures integer;
  v_evidence_failures integer;
  v_rollback_failures integer;
begin
  v_month_start:=date_trunc('month',coalesce(p_month,current_date))::date;
  if extract(year from v_month_start) not between 2025 and 2100 then
    raise exception '조회할 월 범위를 다시 확인해 주세요.' using errcode='P0001';
  end if;
  v_month_end:=(v_month_start+interval '1 month - 1 day')::date;
  v_range_start:=v_month_start-((extract(isodow from v_month_start)::integer-3+7)%7);
  v_range_end:=v_month_end+((2-extract(isodow from v_month_end)::integer+7)%7);

  -- The authenticated landing page does not consume comparisons or calendars.
  if not p_brief then
    select jsonb_build_object(
      'source','LEGACY_SHEET_DB',
      'teamCount',(select count(*) from public.sanctuary_teams),
      'partyCount',(select count(*) from public.sanctuary_parties),
      'slotCount',(select count(*) from public.sanctuary_slots),
      'occupiedSlotCount',(select count(*) from public.sanctuary_slots where nullif(btrim(character_name),'') is not null),
      'bySanctuary',(select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.sanctuary_id),'[]'::jsonb)
        from (
          select team.sanctuary_id,
                 count(*)::integer team_count,
                 (select count(*)::integer from public.sanctuary_parties party where party.sanctuary_id=team.sanctuary_id) party_count,
                 (select count(*)::integer from public.sanctuary_slots slot where slot.sanctuary_id=team.sanctuary_id) slot_count,
                 (select count(*)::integer from public.sanctuary_slots slot where slot.sanctuary_id=team.sanctuary_id and nullif(btrim(slot.character_name),'') is not null) occupied_slot_count
            from public.sanctuary_teams team
           group by team.sanctuary_id
        ) row_data)
    ) into v_legacy_cards;

    select jsonb_build_object(
      'source','SERVER_DB',
      'teamCount',(select count(*) from private.sanctuary_management_teams_v412),
      'activeTeamCount',(select count(*) from private.sanctuary_management_teams_v412 where status in ('ACTIVE','FULL')),
      'forceCount',(select count(*) from private.sanctuary_management_forces_v412),
      'partyCount',(select count(*) from private.sanctuary_management_parties_v412),
      'slotCount',(select count(*) from private.sanctuary_management_slots_v412),
      'occupiedSlotCount',(select count(*) from private.sanctuary_management_slots_v412 where character_id is not null),
      'bySanctuary',(select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.sanctuary_id),'[]'::jsonb)
        from (
          select master.id sanctuary_id,master.code,master.name,
                 count(team.team_id)::integer team_count,
                 count(team.team_id) filter(where team.status in ('ACTIVE','FULL'))::integer active_team_count,
                 (select count(*)::integer from private.sanctuary_management_forces_v412 force_row join private.sanctuary_management_teams_v412 force_team on force_team.team_id=force_row.team_id where force_team.sanctuary_id=master.id) force_count,
                 (select count(*)::integer from private.sanctuary_management_parties_v412 party join private.sanctuary_management_teams_v412 party_team on party_team.team_id=party.team_id where party_team.sanctuary_id=master.id) party_count,
                 (select count(*)::integer from private.sanctuary_management_slots_v412 slot join private.sanctuary_management_teams_v412 slot_team on slot_team.team_id=slot.team_id where slot_team.sanctuary_id=master.id) slot_count,
                 (select count(*)::integer from private.sanctuary_management_slots_v412 slot join private.sanctuary_management_teams_v412 slot_team on slot_team.team_id=slot.team_id where slot_team.sanctuary_id=master.id and slot.character_id is not null) occupied_slot_count
            from public.sanctuary_master master
            left join private.sanctuary_management_teams_v412 team on team.sanctuary_id=master.id
           where master.management_visible
           group by master.id,master.code,master.name
        ) row_data)
    ) into v_new_cards;

    select jsonb_build_object(
      'month',to_char(v_month_start,'YYYY-MM'),
      'rangeStart',v_range_start,
      'rangeEnd',v_range_end,
      'weekStartsOn','WEDNESDAY',
      'legacy',jsonb_build_object(
        'scheduleCount',(select count(*) from public.sanctuary_schedules),
        'monthOccurrenceCount',(select count(*) from public.sanctuary_schedules where target_date between v_range_start and v_range_end),
        'durationDistribution',(select coalesce(jsonb_agg(to_jsonb(duration_row) order by duration_row.duration_minutes),'[]'::jsonb)
          from (
            select round(extract(epoch from(ends_at-starts_at))/60)::integer duration_minutes,count(*)::integer count
              from public.sanctuary_schedules
             where starts_at is not null and ends_at is not null
             group by 1
          ) duration_row)
      ),
      'server',jsonb_build_object(
        'activeRuleCount',(select count(*) from private.sanctuary_management_schedule_rules_v412 where status='ACTIVE'),
        'monthOccurrenceCount',(select count(*)
          from private.sanctuary_management_schedule_rules_v412 rule
          join private.sanctuary_management_teams_v412 team on team.team_id=rule.team_id and team.status in ('ACTIVE','FULL')
          cross join lateral private.kinojo_sm_rule_occurrences_v437(rule.schedule_id,v_range_start,v_range_end) occurrence
         where rule.status='ACTIVE'),
        'durationDistribution',(select coalesce(jsonb_agg(to_jsonb(duration_row) order by duration_row.duration_minutes),'[]'::jsonb)
          from (
            select duration_minutes,count(*)::integer count
              from private.sanctuary_management_schedule_rules_v412
             where status='ACTIVE'
             group by duration_minutes
          ) duration_row)
      ),
      'comparisonClass','EXPECTED_PARALLEL_SCOPE',
      'explanation','기존 일정은 Sheet 기반 운영 이력이고 신규 일정은 팀 단위 Server 규칙이므로 건수 일치를 요구하지 않습니다. 월 범위·수요일 경계·30분 단위·팀 단위 시간을 공통 검증합니다.'
    ) into v_schedule;
  end if;

  with check_rows as (
    select 'FORCE_CAPACITY_10'::text code,'신규 포스 정원 10명'::text label,
           (select count(*) from private.sanctuary_management_forces_v412 where capacity<>10)::bigint fail_count
    union all select 'TWO_PARTIES_PER_FORCE','포스당 2파티',
           (select count(*) from private.sanctuary_management_forces_v412 force_row where (select count(*) from private.sanctuary_management_parties_v412 party where party.force_id=force_row.force_id)<>2)::bigint
    union all select 'PARTY_CAPACITY_5','파티 정원 5명',
           (select count(*) from private.sanctuary_management_parties_v412 where capacity<>5)::bigint
    union all select 'FIVE_SLOTS_PER_PARTY','파티당 슬롯 5개',
           (select count(*) from private.sanctuary_management_parties_v412 party where (select count(*) from private.sanctuary_management_slots_v412 slot where slot.party_id=party.party_id)<>5)::bigint
    union all select 'NO_FORCE_OWNER_DUPLICATE','포스별 이용자 1캐릭터',
           (select count(*) from (select force_id,owner_member_id from private.sanctuary_management_slots_v412 where character_id is not null and owner_member_id is not null group by force_id,owner_member_id having count(*)>1) duplicate_owner)::bigint
    union all select 'NO_SLOT_OVERFLOW','파티·포스 정원 초과 없음',
           ((select count(*) from private.sanctuary_management_parties_v412 party where (select count(*) from private.sanctuary_management_slots_v412 slot where slot.party_id=party.party_id and slot.character_id is not null)>party.capacity)
            +(select count(*) from private.sanctuary_management_forces_v412 force_row where (select count(*) from private.sanctuary_management_slots_v412 slot where slot.force_id=force_row.force_id and slot.character_id is not null)>force_row.capacity))::bigint
    union all select 'SCHEDULE_30_MINUTE_UNIT','일정 최소·단위 30분',
           (select count(*) from private.sanctuary_management_schedule_rules_v412 where status='ACTIVE' and (duration_minutes<30 or mod(duration_minutes,30)<>0))::bigint
    union all select 'SCHEDULE_OCCURRENCE_DURATION','발생 일정 진행 시간 일치',
           (select count(*) from private.sanctuary_management_schedule_rules_v412 rule cross join lateral private.kinojo_sm_rule_occurrences_v437(rule.schedule_id,v_range_start,v_range_end) occurrence where rule.status='ACTIVE' and round(extract(epoch from(occurrence.end_at-occurrence.start_at))/60)::integer<>rule.duration_minutes)::bigint
    union all select 'WEDNESDAY_TO_TUESDAY_RANGE','수요일~화요일 월 범위',
           (case when extract(isodow from v_range_start)::integer=3 and extract(isodow from v_range_end)::integer=2 then 0 else 1 end)::bigint
    union all select 'COMMAND_IDEMPOTENCY','중복 요청 결과 단일화',
           (select count(*) from (select actor_member_id,request_key from private.sanctuary_management_commands_v412 group by actor_member_id,request_key having count(*)>1) duplicate_command)::bigint
    union all select 'COMMAND_AUDIT_LINK','명령별 감사 기록 연결',
           (select count(*) from private.sanctuary_management_commands_v412 command_row where not exists(select 1 from private.sanctuary_management_audit_events_v412 audit where audit.actor_member_id=command_row.actor_member_id and audit.request_key=command_row.request_key))::bigint
    union all select 'NO_ACTIVE_LEASE_DUPLICATE','유효 편집 잠금 팀별 1개',
           (select count(*) from (select team_id from private.sanctuary_management_edit_leases_v412 where expires_at>statement_timestamp() group by team_id having count(*)>1) duplicate_lease)::bigint
    union all select 'NO_PENDING_SUPPORT_DUPLICATE','대기 지원 중복 없음',
           (select count(*) from (select item.force_id,item.owner_member_id from private.sanctuary_management_support_items_v412 item where item.status='PENDING' group by item.force_id,item.owner_member_id having count(*)>1) duplicate_support)::bigint
  )
  select coalesce(jsonb_agg(jsonb_build_object('code',code,'label',label,'status',case when fail_count=0 then 'PASS' else 'FAIL' end,'failureCount',fail_count) order by code),'[]'::jsonb),
         count(*) filter(where fail_count<>0)::integer
    into v_checks,v_structural_failures
    from check_rows;

  select coalesce(jsonb_agg(jsonb_build_object(
    'checkCode',check_code,'stageItem',stage_item,'status',status,'source',source,
    'details',details,'verifiedAt',verified_at
  ) order by stage_item),'[]'::jsonb),
  count(*) filter(where status<>'PASS')::integer
    into v_evidence,v_evidence_failures
    from private.sanctuary_management_stage6_evidence_v445;

  select coalesce((select jsonb_build_object(
    'rehearsalId',rehearsal_id,'fromMode',from_mode,'closedMode',closed_mode,
    'restoredMode',restored_mode,'reason',reason,'closedAt',closed_at,
    'restoredAt',restored_at,'verification',verification,
    'restored',restored_mode='PILOT' and restored_at is not null
  ) from private.sanctuary_management_rollout_rehearsals_v445 order by rehearsal_id desc limit 1),
  jsonb_build_object('restored',false)) into v_rollback;
  v_rollback_failures:=case when coalesce((v_rollback->>'restored')::boolean,false) then 0 else 1 end;

  select jsonb_build_object(
    'proposalVersion',1,
    'preserve',jsonb_build_array(
      jsonb_build_object('object','public.sanctuary_master','rowCount',(select count(*) from public.sanctuary_master),'ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.sanctuary_master),'reason','성역 1~4 공식 이름·노출·출시일 원본 유지'),
      jsonb_build_object('object','private.sanctuary_management_audit_events_v412','rowCount',(select count(*) from private.sanctuary_management_audit_events_v412),'idRange',(select jsonb_build_array(min(audit_id),max(audit_id)) from private.sanctuary_management_audit_events_v412),'reason','시험 운영 감사 이력 보존'),
      jsonb_build_object('object','private.sanctuary_management_commands_v412','rowCount',(select count(*) from private.sanctuary_management_commands_v412),'idRange',(select jsonb_build_array(min(command_id),max(command_id)) from private.sanctuary_management_commands_v412),'reason','중복 방지·복구 검증 이력 보존')
    ),
    'migrate','[]'::jsonb,
    'archive',jsonb_build_array(
      jsonb_build_object('object','private.sanctuary_management_teams_v412','rowCount',(select count(*) from private.sanctuary_management_teams_v412),'ids',(select coalesce(jsonb_agg(team_id order by team_id),'[]'::jsonb) from private.sanctuary_management_teams_v412),'reason','정식 오픈 전 시험 팀 전체를 해산 상태로 보관'),
      jsonb_build_object('object','public.sanctuary_schedules','rowCount',(select count(*) from public.sanctuary_schedules),'ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.sanctuary_schedules),'reason','기존 일정 화면 이력 백업 후 신규 팀 일정으로 대체'),
      jsonb_build_object('object','public.sanctuary_schedule_teams','rowCount',(select count(*) from public.sanctuary_schedule_teams),'ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.sanctuary_schedule_teams),'reason','기존 일정-팀 연결 이력 보관')
    ),
    'initialize',jsonb_build_array(
      jsonb_build_object('object','public.sanctuary_slots','rowCount',(select count(*) from public.sanctuary_slots),'occupiedRowCount',(select count(*) from public.sanctuary_slots where nullif(btrim(character_name),'') is not null),'occupiedIds',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.sanctuary_slots where nullif(btrim(character_name),'') is not null),'reason','기존 시트 기반 파티 편성을 빈 상태로 시작'),
      jsonb_build_object('object','private.sanctuary_management_slots_v412','rowCount',(select count(*) from private.sanctuary_management_slots_v412),'occupiedRowCount',(select count(*) from private.sanctuary_management_slots_v412 where character_id is not null),'occupiedIds',(select coalesce(jsonb_agg(slot_id order by slot_id),'[]'::jsonb) from private.sanctuary_management_slots_v412 where character_id is not null),'reason','시험 팀 슬롯을 정식 운영 편성과 분리')
    ),
    'stop',jsonb_build_array(
      jsonb_build_object('object','public.sanctuary_sheet_sync_jobs','rowCount',(select count(*) from public.sanctuary_sheet_sync_jobs),'ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.sanctuary_sheet_sync_jobs),'reason','Stage 7에서 성역 전용 자동·수동 Sheet 동기화 중지')
    ),
    'executionPolicy','이 목록은 승인 대상 산출물이며 Stage 6에서는 어떤 초기화·해산·동기화 중지도 실행하지 않습니다.'
  ) into v_targets;

  -- Reuse the exact approval checks and canonical target normalization.
  if p_brief then
    return jsonb_build_object(
      'scopeHash',private.kinojo_sm_transition_scope_hash_v445(v_targets),
      'unresolvedCount',v_structural_failures+v_evidence_failures+v_rollback_failures,
      'readyForApproval',v_structural_failures+v_evidence_failures+v_rollback_failures=0
    );
  end if;

  v_scope_hash:=encode(extensions.digest(convert_to(v_targets::text,'UTF8'),'sha256'),'hex');

  return jsonb_build_object(
    'ok',true,
    'apiVersion',1.7,
    'schemaVersion',445,
    'databaseContract',445,
    'generatedAt',statement_timestamp(),
    'cardComparison',jsonb_build_object(
      'legacy',v_legacy_cards,'server',v_new_cards,
      'comparisonClass','EXPECTED_PARALLEL_SCOPE',
      'explanation','기존 카드는 Sheet 편성, 신규 카드는 팀 아래 복수 포스를 갖는 Server 편성이므로 건수 일치를 요구하지 않습니다. 신규 2파티×5슬롯과 정원·중복 불변 조건을 비교 기준으로 사용합니다.'
    ),
    'scheduleComparison',v_schedule,
    'operations',jsonb_build_object(
      'commandCount',(select count(*) from private.sanctuary_management_commands_v412),
      'auditEventCount',(select count(*) from private.sanctuary_management_audit_events_v412),
      'pendingSupportCount',(select count(*) from private.sanctuary_management_support_items_v412 where status='PENDING'),
      'activeLeaseCount',(select count(*) from private.sanctuary_management_edit_leases_v412 where expires_at>statement_timestamp()),
      'checks',v_checks
    ),
    'evidence',v_evidence,
    'rollback',v_rollback,
    'targets',v_targets,
    'scopeHash',v_scope_hash,
    'structuralFailureCount',v_structural_failures,
    'evidenceFailureCount',v_evidence_failures,
    'unresolvedCount',v_structural_failures+v_evidence_failures+v_rollback_failures,
    'readyForApproval',v_structural_failures+v_evidence_failures+v_rollback_failures=0
  );
end;
$function$;
revoke all on function private.kinojo_sm_transition_project_v445(date,boolean) from public,anon,authenticated,service_role;

-- Compare both paths against the currently installed function before cutover.
do $verify$
declare
  baseline jsonb;
  brief jsonb;
begin
  baseline:=private.kinojo_sm_transition_snapshot_raw_v445(current_date);
  if baseline is distinct from private.kinojo_sm_transition_project_v445(current_date,false) then
    raise exception 'Full review mismatch';
  end if;
  brief:=private.kinojo_sm_transition_project_v445(current_date,true);
  if brief is distinct from jsonb_build_object(
      'scopeHash',private.kinojo_sm_transition_scope_hash_v445(baseline->'targets'),
      'unresolvedCount',baseline->'unresolvedCount',
      'readyForApproval',baseline->'readyForApproval') then
    raise exception 'Landing page approval mismatch';
  end if;
end;
$verify$;

CREATE OR REPLACE FUNCTION private.kinojo_sm_transition_snapshot_raw_v445(p_month date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
begin
  return private.kinojo_sm_transition_project_v445(p_month,false);
end;
$function$;

CREATE OR REPLACE FUNCTION public.kinojo_sanctuary_management_bootstrap_v445(p_credential text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare
  v_base jsonb;
  v_actor jsonb;
  v_member_id bigint;
  v_raw_role text;
  v_snapshot jsonb;
  v_approved boolean:=false;
begin
  v_base:=public.kinojo_sanctuary_management_bootstrap_v439(p_credential);
  v_actor:=private.kinojo_sm_actor_v412(p_credential);
  v_member_id:=nullif(v_actor->>'memberId','')::bigint;
  select upper(replace(coalesce(role,''),' ','_')) into v_raw_role from public.member_codes where id=v_member_id and is_active;
  if v_raw_role in ('MASTER','ADMIN') then
    v_snapshot:=private.kinojo_sm_transition_project_v445(current_date,true);
    select exists(
      select 1
        from private.sanctuary_management_transition_approvals_v445
       where revoked_at is null
         and (
           scope_hash=v_snapshot->>'scopeHash'
           or private.kinojo_sm_transition_scope_hash_v445(scope_payload)=v_snapshot->>'scopeHash'
         )
    ) into v_approved;
  end if;
  return v_base || jsonb_build_object(
    'apiVersion',1.7,'schemaVersion',445,'databaseContract',445,
    'transitionReview',case when v_raw_role in ('MASTER','ADMIN') then jsonb_build_object(
      'canReview',true,
      'canApprove',coalesce((v_snapshot->>'readyForApproval')::boolean,false) and coalesce((v_base->>'writeEnabled')::boolean,false),
      'approved',v_approved,
      'scopeHash',v_snapshot->>'scopeHash',
      'unresolvedCount',(v_snapshot->>'unresolvedCount')::integer
    ) else jsonb_build_object('canReview',false,'canApprove',false,'approved',false,'unresolvedCount',0) end
  );
end;
$function$;
