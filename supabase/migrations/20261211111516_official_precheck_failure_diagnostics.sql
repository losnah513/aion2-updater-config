-- Keep failure evidence separate from durable target logs and raw snapshot storage.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';

-- Fail safely if a newer precheck was installed after this migration was drafted.
do $guard$
begin
  if (select md5(replace(prosrc,chr(13),''))
      from pg_catalog.pg_proc
      where oid='public.kinojo_official_snapshot_precheck_v285(text,text,bigint,jsonb,text)'::regprocedure)
      is distinct from 'cb66033c78a2d2390512458d2a2a064a' then
    raise exception 'OFFICIAL_PRECHECK_SOURCE_CHANGED';
  end if;
end;
$guard$;
create table private.kinojo_official_precheck_failure_diagnostics (
  id bigint generated always as identity primary key,
  target_id bigint not null,
  failure_code text not null,
  second_read boolean not null,
  recorded_at timestamptz not null default clock_timestamp(),
  parser_summary jsonb not null,
  official_input jsonb not null
);
alter table private.kinojo_official_precheck_failure_diagnostics enable row level security;
revoke all on table private.kinojo_official_precheck_failure_diagnostics from public, anon, authenticated, service_role;
create index idx_kinojo_official_precheck_failure_recorded_at
  on private.kinojo_official_precheck_failure_diagnostics (recorded_at);

create function private.kinojo_record_official_precheck_failure(
  p_target_id bigint, p_failure_code text, p_second_read boolean, p_snapshot jsonb, p_parser jsonb
) returns void
language plpgsql
set search_path='pg_catalog'
set lock_timeout='100ms'
as $diagnostic$
declare
  v_equipment jsonb := p_snapshot#>'{officialRaw,equipment,equipment,equipmentList}';
  v_titles jsonb := p_snapshot#>'{officialRaw,info,title,titleList}';
  v_stats jsonb := p_snapshot#>'{officialRaw,info,stat,statList}';
  v_parser_names jsonb := p_parser#>'{gearEvidence,equipmentNames}';
  v_slots jsonb;
  v_descriptions jsonb;
  v_equipment_names jsonb;
  v_item_level text;
begin
  select coalesce(jsonb_agg(left(slot->>'name',240) order by ord), '[]'::jsonb)
  into v_slots
  from jsonb_array_elements(case when jsonb_typeof(v_equipment)='array' then v_equipment else '[]'::jsonb end)
    with ordinality as e(slot,ord)
  where ord <= 10;

  select coalesce(jsonb_agg(value order by title_ord,stat_ord), '[]'::jsonb)
  into v_descriptions
  from (
    select left(stat->>'desc',240) as value,title_ord,stat_ord
    from jsonb_array_elements(case when jsonb_typeof(v_titles)='array' then v_titles else '[]'::jsonb end)
      with ordinality as t(title,title_ord)
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(title->'equipStatList')='array' then title->'equipStatList' else '[]'::jsonb end
    ) with ordinality as v(stat,stat_ord)
    where stat->>'desc' is not null
    order by title_ord,stat_ord limit 64
  ) as descriptions;

  select left(stat->>'value',32) into v_item_level
  from jsonb_array_elements(case when jsonb_typeof(v_stats)='array' then v_stats else '[]'::jsonb end)
    with ordinality as v(stat,ord)
  where lower(btrim(stat->>'type'))='itemlevel'
  order by ord limit 1;

  select coalesce(jsonb_agg(left(name,240) order by ord), '[]'::jsonb)
  into v_equipment_names
  from jsonb_array_elements_text(case when jsonb_typeof(v_parser_names)='array' then v_parser_names else '[]'::jsonb end)
    with ordinality as n(name,ord)
  where ord <= 20;

  insert into private.kinojo_official_precheck_failure_diagnostics
    (target_id,failure_code,second_read,parser_summary,official_input)
  values (
    p_target_id,p_failure_code,p_second_read,
    jsonb_strip_nulls(jsonb_build_object(
      'gearType',left(coalesce(p_parser->>'gearType',p_parser->>'detectedGearType'),32),
      'gearParseStatus',left(p_parser->>'gearParseStatus',64),
      'gearReasonCode',left(coalesce(p_parser->>'gearReasonCode',p_parser#>>'{gearEvidence,gearReasonCode}'),100),
      'visibleSlots',left(p_parser#>>'{gearEvidence,visibleEquipmentSlotCount}',12),
      'namedSlots',left(p_parser#>>'{gearEvidence,namedEquipmentSlotCount}',12),
      'abyssSlots',left(p_parser#>>'{gearEvidence,abyssEquipmentSlotCount}',12),
      'itemLevel',left(p_parser->>'itemLevel',32),
      'combatPower',left(p_parser->>'combatPower',32),
      'equipmentNames',v_equipment_names
    )),
    jsonb_strip_nulls(jsonb_build_object(
      'itemLevelFromStats',v_item_level,
      'itemLevelFromProfile',left(p_snapshot#>>'{officialRaw,info,profile,itemLevel}',32),
      'combatPower',left(p_snapshot#>>'{officialRaw,info,profile,combatPower}',32),
      'titleStatDescriptions',v_descriptions,
      'equipmentSlotCount',case when jsonb_typeof(v_equipment)='array' then jsonb_array_length(v_equipment) end,
      'firstTenEquipmentNames',v_slots
    ))
  );
exception when others then
  raise log 'Official precheck diagnostic write skipped (SQLSTATE %)', SQLSTATE;
end;
$diagnostic$;

revoke all on function private.kinojo_record_official_precheck_failure(bigint,text,boolean,jsonb,jsonb)
  from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.kinojo_official_snapshot_precheck_v285(p_session_id text, p_session_token text, p_target_id bigint, p_snapshot jsonb, p_previous_fingerprint text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_valid jsonb;
  v_target public.lookup_session_targets%rowtype;
  v_master public.character_master%rowtype;
  v_stats jsonb;
  v_parser_text text;
  v_gear_type text;
  v_item integer;
  v_power integer;
  v_char_key text;
  v_same public.extension_character_payloads%rowtype;
  v_opposite public.extension_character_payloads%rowtype;
  v_latest public.extension_character_payloads%rowtype;
  v_fingerprint text;
  v_requires_second boolean := false;
  v_cross_state_stale boolean := false;
  v_equipment_names jsonb := '[]'::jsonb;
begin
  v_valid := public.kinojo_validate_updater_session(p_session_id, p_session_token);
  if coalesce((v_valid->>'ok')::boolean, false) is not true then return v_valid; end if;

  select * into v_target
  from public.lookup_session_targets t
  where t.id = p_target_id
    and t.session_id = p_session_id;
  if not found then
    return jsonb_build_object('ok', false, 'retryable', false, 'code', 'TARGET_NOT_FOUND');
  end if;

  if public.kinojo_identity_name_v285(
       public.kinojo_strip_server_suffix(
         public.kinojo_json_text(p_snapshot, 'characterName', 'character_name', 'name')
       )
     ) <> public.kinojo_identity_name_v285(v_target.character_name)
     or public.kinojo_json_int(p_snapshot, 'serverId', 'server_id') is distinct from v_target.server_id then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'TARGET_IDENTITY_MISMATCH',
      'message', '공식 조회 Snapshot 식별정보가 Target과 달라 저장을 차단했습니다.'
    );
  end if;

  v_parser_text := concat_ws(
    chr(10),
    public.kinojo_json_text(p_snapshot, 'profileHtml', 'profile_html'),
    public.kinojo_json_text(p_snapshot, 'pageText', 'text', 'rawText', 'bodyText'),
    public.kinojo_json_text(p_snapshot, 'visibleText', 'visible_text', 'bodyInnerText')
  );
  v_stats := public.kinojo_extract_aion_stats_from_text(
    v_parser_text,
    v_target.character_name,
    public.kinojo_json_text(p_snapshot, 'gearType', 'gear_type')
  );
  v_gear_type := upper(coalesce(
    public.kinojo_json_text(v_stats, 'gearType', 'detectedGearType'),
    'UNKNOWN'
  ));
  v_item := public.kinojo_json_int(v_stats, 'itemLevel');
  v_power := public.kinojo_json_int(v_stats, 'combatPower');
  v_char_key := nullif(trim(coalesce(
    public.kinojo_json_text(v_stats, 'charKey', 'char_key'),
    public.kinojo_json_text(p_snapshot, 'charKey', 'char_key'),
    ''
  )), '');
  v_equipment_names := coalesce(v_stats#>'{gearEvidence,equipmentNames}', '[]'::jsonb);

  if v_gear_type not in ('PVE', 'PVP') or v_item is null or v_power is null then
    perform private.kinojo_record_official_precheck_failure(p_target_id, 'OFFICIAL_PRECHECK_PARSE_FAILED',
      p_previous_fingerprint is not null, p_snapshot, v_stats);
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_PRECHECK_PARSE_FAILED',
      'message', '공식 조회 수치와 장비 유형의 완전한 쌍을 확인하지 못했습니다.',
      'parser', v_stats
    );
  end if;

  select * into v_master
  from public.character_master cm
  where cm.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(cm.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
  order by
    case when cm.character_name = v_target.character_name then 0 else 1 end,
    cm.updated_at desc nulls last,
    cm.id desc
  limit 1;

  if v_master.id is not null
     and coalesce(trim(v_master.char_key), '') <> ''
     and coalesce(v_char_key, '') <> ''
     and trim(v_master.char_key) <> v_char_key then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'CHAR_KEY_MISMATCH',
      'message', '공식 조회 고유키가 기존 character_master와 달라 저장을 차단했습니다.'
    );
  end if;

  if v_char_key is not null and exists (
    select 1
    from public.character_master cm
    where trim(coalesce(cm.char_key, '')) = v_char_key
      and public.kinojo_identity_name_v285(cm.character_name)
          <> public.kinojo_identity_name_v285(v_target.character_name)
      and coalesce(cm.is_active, true) is true
      and coalesce(cm.visibility_excluded, false) is false
  ) then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'CHAR_KEY_ALREADY_BOUND',
      'message', '공식 조회 고유키가 다른 활성 캐릭터에 연결되어 저장을 차단했습니다.'
    );
  end if;

  select * into v_same
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type = v_gear_type
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
    and p.parsed_item_level > 0
    and p.parsed_combat_power > 0
  order by p.received_at desc, p.id desc
  limit 1;

  select * into v_opposite
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type = case when v_gear_type = 'PVE' then 'PVP' else 'PVE' end
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
    and p.parsed_item_level > 0
    and p.parsed_combat_power > 0
  order by p.received_at desc, p.id desc
  limit 1;

  select * into v_latest
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type in ('PVE', 'PVP')
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
  order by p.received_at desc, p.id desc
  limit 1;

  v_cross_state_stale :=
    v_opposite.id is not null
    and v_same.id is not null
    and v_power = v_opposite.parsed_combat_power
    and v_item is distinct from v_opposite.parsed_item_level
    and v_power is distinct from v_same.parsed_combat_power;

  if v_cross_state_stale then
    perform private.kinojo_record_official_precheck_failure(p_target_id, 'OFFICIAL_CROSS_ENDPOINT_STALE_STATE',
      p_previous_fingerprint is not null, p_snapshot, v_stats);
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_CROSS_ENDPOINT_STALE_STATE',
      'message', '장비 유형은 바뀌었지만 전투력이 반대 장비 원본과 동일해 혼합 응답으로 판정했습니다.',
      'gearType', v_gear_type,
      'itemLevel', v_item,
      'combatPower', v_power,
      'sameGearPreviousPower', v_same.parsed_combat_power,
      'oppositeGearPower', v_opposite.parsed_combat_power
    );
  end if;

  v_requires_second :=
    (v_latest.id is not null and v_latest.gear_type is distinct from v_gear_type)
    or (
      v_same.id is not null
      and (
        abs(v_power - v_same.parsed_combat_power)
          >= greatest(50000, ceil(v_same.parsed_combat_power * 0.15)::integer)
        or abs(v_item - v_same.parsed_item_level) >= 500
      )
    );

  v_fingerprint := md5(concat_ws(
    '|',
    v_target.server_id::text,
    public.kinojo_identity_name_v285(v_target.character_name),
    coalesce(v_char_key, ''),
    v_gear_type,
    v_item::text,
    v_power::text,
    v_equipment_names::text
  ));

  if coalesce(trim(p_previous_fingerprint), '') <> ''
     and trim(p_previous_fingerprint) <> v_fingerprint then
    perform private.kinojo_record_official_precheck_failure(p_target_id, 'OFFICIAL_STATE_CHANGED_DURING_READ',
      p_previous_fingerprint is not null, p_snapshot, v_stats);
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_STATE_CHANGED_DURING_READ',
      'message', '연속 공식 조회 사이에 장비 또는 수치가 바뀌어 이번 Snapshot 저장을 보류합니다.',
      'previousFingerprint', p_previous_fingerprint,
      'fingerprint', v_fingerprint
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'accepted', true,
    'retryable', false,
    'requiresSecondRead', v_requires_second and coalesce(trim(p_previous_fingerprint), '') = '',
    'fingerprint', v_fingerprint,
    'gearType', v_gear_type,
    'itemLevel', v_item,
    'combatPower', v_power,
    'charKey', v_char_key,
    'parser', v_stats,
    'message', case
      when v_requires_second and coalesce(trim(p_previous_fingerprint), '') = ''
        then '장비 전환 또는 급변 감지 · 연속 공식 조회 검증 필요'
      else '공식 조회 Snapshot 사전 검증 완료'
    end
  );
end;
$function$;

select cron.schedule('kinojo-official-precheck-diagnostics-expiry', '37 * * * *',
  $job$set statement_timeout='5s'; set lock_timeout='500ms';
    delete from private.kinojo_official_precheck_failure_diagnostics
    where recorded_at < statement_timestamp() - interval '7 days';$job$);
commit;
