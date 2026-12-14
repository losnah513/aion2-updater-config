begin;
-- Existing force enum HARD represents Rudra challenge. Keep team IDs and roster data untouched.
create table private.content_entry_requirements (
  position smallint primary key,
  category text not null,
  name text not null,
  min_level smallint not null check (min_level > 0),
  min_combat_power integer check (min_combat_power > 0),
  tier smallint,
  mode_label text not null,
  sanctuary_code text,
  mode_key text,
  unique(category,name,mode_label),
  unique(sanctuary_code,mode_key),
  check (category <> '성역' or (sanctuary_code is not null and mode_key is not null and min_combat_power is not null))
);
alter table private.content_entry_requirements enable row level security;
revoke all on private.content_entry_requirements from public, anon, authenticated;
insert into private.content_entry_requirements values
  (1, '탐험', '크라오 동굴', 20, null, null, '', null, null),
  (2, '탐험', '우루구구 협곡', 28, null, null, '', null, null),
  (3, '탐험', '불의 신전', 35, null, null, '', null, null),
  (4, '탐험', '드라웁니르', 45, null, null, '', null, null),
  (5, '탐험', '바크론의 공중섬', 45, null, null, '', null, null),
  (6, '탐험', '사나운 뿔 암굴', 45, null, null, '', null, null),
  (7, '탐험', '죽은 드라마타의 둥지', 45, 200000, null, '', null, null),
  (8, '탐험', '무의 요람', 45, 200000, null, '', null, null),
  (9, '탐험', '환영의 회랑', 45, 280000, null, '', null, null),
  (10, '탐험', '푸른 숨의 섬', 45, 280000, null, '', null, null),
  (11, '탐험', '타락한 데바의 성', 50, 400000, null, '', null, null),
  (12, '탐험', '잠식된 데우스 연구기지', 50, 400000, null, '', null, null),
  (13, '정복', '드라웁니르', 45, 80000, 1, '', null, null),
  (14, '정복', '우루구구 협곡', 45, 100000, 2, '', null, null),
  (15, '정복', '불의 신전', 45, 120000, 3, '', null, null),
  (16, '정복', '푸른 숨의 섬', 45, 280000, 4, '', null, null),
  (17, '정복', '타락한 데바의 성', 50, 400000, 5, '보통', null, null),
  (18, '정복', '타락한 데바의 성', 50, 500000, 5, '어려움', null, null),
  (19, '정복', '잠식된 데우스 연구기지', 50, 400000, 5, '보통', null, null),
  (20, '정복', '잠식된 데우스 연구기지', 50, 500000, 5, '어려움', null, null),
  (21, '정복', '광신의 우루구구 협곡', 50, 800000, 6, '보통', null, null),
  (22, '정복', '광신의 우루구구 협곡', 50, 1000000, 6, '어려움', null, null),
  (23, '시련', '불의 신전', 50, 700000, null, '', null, null),
  (24, '초월', '가라앉은 생명의 신전', 45, 100000, 5, '1단계', null, null),
  (25, '초월', '가라앉은 생명의 신전', 45, 200000, 5, '2단계', null, null),
  (26, '초월', '가라앉은 생명의 신전', 45, 280000, 5, '3단계', null, null),
  (27, '초월', '가라앉은 생명의 신전', 45, 350000, 5, '4단계', null, null),
  (28, '초월', '노이란의 숨겨진 유산', 50, 400000, 6, '1단계', null, null),
  (29, '초월', '노이란의 숨겨진 유산', 50, 500000, 6, '2단계', null, null),
  (30, '초월', '노이란의 숨겨진 유산', 50, 600000, 6, '3단계', null, null),
  (31, '초월', '에라쿠스 유적', 55, 800000, 7, '1단계', null, null),
  (32, '초월', '에라쿠스 유적', 55, 1000000, 7, '2단계', null, null),
  (33, '초월', '에라쿠스 유적', 55, 1200000, 7, '3단계', null, null),
  (34, '성역', '심연의 재련 : 루드라', 45, 150000, null, '보통', 'rudra', 'normal'),
  (35, '성역', '심연의 재련 : 루드라', 55, 1200000, null, '챌린지', 'rudra', 'hard'),
  (36, '성역', '침식의 정화소', 45, 200000, null, '', 'bagot', 'default'),
  (37, '성역', '무스펠의 성배', 45, 380000, null, '쉬움', 'kaldrix', 'easy'),
  (38, '성역', '무스펠의 성배', 45, 400000, null, '보통', 'kaldrix', 'normal'),
  (39, '성역', '무스펠의 성배', 45, 450000, null, '어려움', 'kaldrix', 'hard'),
  (40, '성역', '비탄의 설원', 50, 700000, null, '쉬움', 'sanctuary4', 'easy'),
  (41, '성역', '비탄의 설원', 50, 750000, null, '보통', 'sanctuary4', 'normal'),
  (42, '성역', '비탄의 설원', 50, 800000, null, '어려움', 'sanctuary4', 'hard');

-- Preserve other metadata. The existing entryModes interface is also used by the waitlist.
do $catalog$
declare changed int;
begin
  update public.sanctuary_master m set
    metadata = m.metadata || jsonb_build_object('entryModes', a.modes,
      'waitlistDefaultMode', case when m.code='bagot' then 'default' else 'normal' end),
    updated_at = now()
  from (
    select sanctuary_code, jsonb_agg(jsonb_build_object('key',mode_key,
      'label',coalesce(nullif(mode_label,''),'입장 가능'),'minLevel',min_level,
      'minCombatPower',min_combat_power,'sortOrder',n) order by position) modes
    from (select *,row_number() over(partition by sanctuary_code order by position) n
          from private.content_entry_requirements where sanctuary_code is not null) r
    group by sanctuary_code
  ) a where a.sanctuary_code=m.code and m.metadata->'entryModes' = (select modes from (values
('rudra', '[{"key":"default","label":"입장 가능","sortOrder":1,"minItemLevel":2700}]'::jsonb),
('bagot', '[{"key":"default","label":"입장 가능","sortOrder":1,"minItemLevel":3500}]'::jsonb),
('kaldrix', '[{"key":"normal","label":"보통","sortOrder":1,"minItemLevel":4300},{"key":"hard","label":"어려움","sortOrder":2,"minItemLevel":4500}]'::jsonb),
('sanctuary4', '[{"key":"easy","label":"쉬움","sortOrder":1,"minItemLevel":5800},{"key":"normal","label":"보통","sortOrder":2,"minItemLevel":6000},{"key":"hard","label":"어려움","sortOrder":3,"minItemLevel":6200}]'::jsonb)) prev(code,modes) where prev.code=m.code);
  get diagnostics changed = row_count;
  if changed <> 4 then raise exception 'Unexpected sanctuary catalog'; end if;
end
$catalog$;

-- Only replace known definitions. Preserve signature, owner, execution grants and caller checks.
-- Legacy ...min_item_level... identifiers remain for dependencies, but now carry PvE combat power.
do $upgrade$
declare
  target record;
  pair text[];
  fn oid;
  definition text;
  body text;
begin
  for target in select * from (values
    ('public.kinojo_sanctuary_management_command_v454', '42238cbfb16fe096b737bf29b4670dba', '7c0483d485a6c97273cede4638c39876',array[
        array[$before$        raise exception '해당 포스 아이템레벨을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 전투력을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001';$after$],
        array[$before$         and coalesce(nullif(v_rule->>'itemLevelThreshold', '')::integer, 0) < v_minimum then$before$,
              $after$         and coalesce(nullif(v_rule->>'powerThreshold', '')::integer, 0) < v_minimum then$after$],
        array[$before$        raise exception '포스 아이템레벨 배치 조건은 성역 최소치보다 낮을 수 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '포스 전투력 배치 조건은 성역 최소치보다 낮을 수 없습니다.' using errcode = 'P0001';$after$],
        array[$before$        raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      raise exception '현재 포스 아이템레벨을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001';$before$,
              $after$      raise exception '현재 포스 전투력을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$      raise exception '해당 포스 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      if upper(coalesce(v_rule->>'ruleType', '')) = 'ITEM_LEVEL_MIN'$before$,
              $after$      if upper(coalesce(v_rule->>'ruleType', '')) = 'POWER_MIN'$after$]
    ]),
    ('private.kinojo_sm_force_roster_v454', '4a890ae9117817725e89aee284c87fc7', '37eb6eb5eec68722215198b2ff3f5bd5',array[
        array[$before$      'minimumItemLevel', v_record.minimum_item_level$before$,
              $after$      'minimumCombatPower', v_record.minimum_item_level$after$]
    ]),
    ('private.kinojo_sm_support_characters_v454', '8514ef0b4aab3eb98b4e8dbbd0853d2b', '5f5f266cff6a8ee3aa4e72ce82019455',array[
        array[$before$      'itemLevelEligible', jsonb_array_length(v_available) > 0$before$,
              $after$      'combatPowerEligible', jsonb_array_length(v_available) > 0$after$],
        array[$before$      'itemLevel', v_item_level,$before$,
              $after$      'itemLevel', v_item_level, 'power', (select latest_pve_combat_power from public.character_master where id=v_character_id),$after$]
    ]),
    ('private.kinojo_sm_support_payload_v454', 'd8e46db0869976944e939201b9122cee', '603e6a77d8d17af80613a748cff73b95',array[
        array[$before$        raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 전투력을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$        raise exception '해당 포스 아이템레벨을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 전투력을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001';$after$]
    ]),
    ('public.kinojo_sanctuary_management_balance_proposal_v454', 'ba381124f0e832889f685279ac3de173', '13b7a9bd51f2da77cc44d49416b8c93e',array[
        array[$before$    raise exception '포스 아이템레벨 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001';$before$,
              $after$    raise exception '포스 전투력 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001';$after$]
    ]),
    ('public.kinojo_sanctuary_waitlist_slot_detail_v316', 'aadf38ebe4abd6d31ac286a0fd6754ac', '1ea85b93dc6d19a8658377f2d3273896',array[
        array[$before$    return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','현재 아이템레벨로 입장할 수 없는 성역입니다.');$before$,
              $after$    return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','현재 전투력으로 입장할 수 없는 성역입니다.');$after$],
        array[$before$    where v_candidate.latest_pve_item_level >= nullif(mode->>'minItemLevel','')::integer$before$,
              $after$    where v_candidate.latest_pve_combat_power >= nullif(mode->>'minCombatPower','')::integer$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v453', 'dcc3abefad0f70d569ac421d86a54f1a', 'a2034f7f0cd55b8126d78581759fc2f8',array[
        array[$before$      when v_minimum is not null and coalesce(character.latest_pve_item_level, 0) < v_minimum then 'ITEM_LEVEL_INSUFFICIENT'$before$,
              $after$      when v_minimum is not null and coalesce(character.latest_pve_combat_power, 0) < v_minimum then 'COMBAT_POWER_INSUFFICIENT'$after$],
        array[$before$      when v_minimum is not null and coalesce(character.latest_pve_item_level, 0) < v_minimum then '캐릭터의 아이템레벨이 부족합니다'$before$,
              $after$      when v_minimum is not null and coalesce(character.latest_pve_combat_power, 0) < v_minimum then '캐릭터의 전투력이 부족합니다'$after$],
        array[$before$    'itemLevelEligible', v_minimum is null or coalesce(character.latest_pve_item_level, 0) >= v_minimum,$before$,
              $after$    'combatPowerEligible', v_minimum is null or coalesce(character.latest_pve_combat_power, 0) >= v_minimum,$after$],
        array[$before$    'minimumItemLevel', v_minimum,$before$,
              $after$    'minimumCombatPower', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v454', '1434bab8c2424cc5d7b301d6542eaa77', '397027e41dea977cc9e79fb546c40cab',array[
        array[$before$  return (v_base - 'characters' - 'characterCount' - 'minimumItemLevel' - 'apiVersion' - 'schemaVersion' - 'databaseContract')$before$,
              $after$  return (v_base - 'characters' - 'characterCount' - 'minimumCombatPower' - 'apiVersion' - 'schemaVersion' - 'databaseContract')$after$],
        array[$before$        when not v_eligible then 'ITEM_LEVEL_INSUFFICIENT'$before$,
              $after$        when not v_eligible then 'COMBAT_POWER_INSUFFICIENT'$after$],
        array[$before$        when not v_eligible then '캐릭터의 아이템레벨이 부족합니다'$before$,
              $after$        when not v_eligible then '캐릭터의 전투력이 부족합니다'$after$],
        array[$before$      'itemLevelEligible', v_eligible,$before$,
              $after$      'combatPowerEligible', v_eligible,$after$],
        array[$before$      'minimumItemLevel', v_minimum,$before$,
              $after$      'minimumCombatPower', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_character_search_v457', '2c3b5e33811f30a4178d45a030d219c3', '387478c3778d7d9adcf3fc5046bdff43',array[
        array[$before$     and v_character.latest_pve_item_level is not null then$before$,
              $after$     and v_character.latest_pve_combat_power > 0 then$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v457', '0f609e79351f8b2224e7100c03e9fbc8', 'c0626d4fda86728efa2c972568cc67cb',array[
        array[$before$    'itemLevelEligible',true,'alreadyAssignedToOtherForce',false,'scheduleConflict',false,'disabledCode','','disabledMessage',''$before$,
              $after$    'combatPowerEligible',true,'alreadyAssignedToOtherForce',false,'scheduleConflict',false,'disabledCode','','disabledMessage',''$after$],
        array[$before$    'ok',true,'apiVersion',2.3,'schemaVersion',457,'databaseContract',457,'forceId',null,'minimumItemLevel',null,$before$,
              $after$    'ok',true,'apiVersion',2.3,'schemaVersion',457,'databaseContract',457,'forceId',null,'minimumCombatPower',null,$after$]
    ]),
    ('public.kinojo_sanctuary_management_character_search_v452', '69a8ee3b0d23bbd59445557bce32fe10', 'f7017b41bb08ed469d7b6d5328c9f8c7',array[
        array[$before$  if v_character.latest_pve_combat_power is not null and v_character.latest_pve_item_level is not null then$before$,
              $after$  if v_character.latest_pve_combat_power is not null and v_character.latest_pve_combat_power > 0 then$after$]
    ]),
    ('public.kinojo_sanctuary_management_command_v452', '0e5d2ec675aa691ee4abd17574f8126e', '57f1670bd7e097200480a4c150155a48',array[
        array[$before$      and not private.kinojo_sm_character_eligible_v452(nullif(slot_item->>'characterId', '')::bigint, v_minimum)$before$,
              $after$      and not private.kinojo_sm_character_eligible_v452(nullif(slot_item->>'characterId', '')::bigint, coalesce(private.kinojo_sm_min_item_level_v452(v_sanctuary.id,force_item->>'difficulty'),v_minimum))$after$],
        array[$before$            or (v_minimum is not null and nullif(rule_item->>'itemLevelThreshold', '')::integer < v_minimum)$before$,
              $after$            -- Optional gear targets are independent of entry power.$after$],
        array[$before$  ) then raise exception '해당 성역 아이템레벨을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '해당 성역 전투력을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$      ) then raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$      ) then raise exception '해당 성역 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$  ) then raise exception '현재 성역 아이템레벨을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '현재 성역 전투력을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$  ) then raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '해당 성역 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$    'difficulty', v_difficulty, 'minimumItemLevel', v_minimum, 'compositionRulesVersion', 2,$before$,
              $after$    'difficulty', v_difficulty, 'minimumCombatPower', v_minimum, 'compositionRulesVersion', 2,$after$],
        array[$before$          and (v_minimum is null or character.latest_pve_item_level >= v_minimum)$before$,
              $after$          and character.latest_pve_combat_power >= coalesce(private.kinojo_sm_min_item_level_v452(v_sanctuary.id,force_item->>'difficulty'),v_minimum)$after$]
    ]),
    ('public.kinojo_sanctuary_waitlist_assign_prepare_v316', '23dcf9515dfa44f819f5ebc6e38c77c5', '53949295424e78e0817ac0638cc3130f',array[
        array[$before$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_item_level>=nullif(mode->>'minItemLevel','')::integer) then return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','입장 아이템레벨을 충족하지 못합니다.'); end if;$before$,
              $after$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_combat_power>=nullif(mode->>'minCombatPower','')::integer) then return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','입장 전투력을 충족하지 못합니다.'); end if;$after$]
    ]),
    ('public.kinojo_web_get_sanctuary_waitlist_v315', '2e13b23877bb5a70f3de3c7492cc4219', 'e2d109a10e614b4da8538b330d700cf9',array[
        array[$before$          where c.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer$before$,
              $after$          where c.combat_power >= nullif(mode->>'minCombatPower', '')::integer$after$],
        array[$before$      coalesce(c.latest_pve_combat_power, c.latest_power_total, 0) as combat_power,$before$,
              $after$      c.latest_pve_combat_power as combat_power,$after$],
        array[$before$        where c.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer$before$,
              $after$        where c.latest_pve_combat_power >= nullif(mode->>'minCombatPower', '')::integer$after$],
        array[$before$            min(nullif(mode->>'minItemLevel', '')::integer) as minimum_item_level,$before$,
              $after$            min(nullif(mode->>'minCombatPower', '')::integer) as minimum_item_level,$after$],
        array[$before$                  'minItemLevel', nullif(mode->>'minItemLevel', '')::integer,$before$,
              $after$                  'minCombatPower', nullif(mode->>'minCombatPower', '')::integer,$after$],
        array[$before$              'minimumItemLevel', eligible.minimum_item_level,$before$,
              $after$              'minimumCombatPower', eligible.minimum_item_level,$after$],
        array[$before$      'itemLevelField', 'latest_pve_item_level',$before$,
              $after$      'entryField', 'latest_pve_combat_power',$after$],
        array[$before$      and c.latest_pve_item_level is not null$before$,
              $after$      and c.latest_pve_combat_power is not null$after$]
    ]),
    ('public.kinojo_web_get_sanctuary_waitlist_recommendations_v315', '1802f06f7679eed59bdaf1749345108e', '8c309763dcccfbf18ffb7aa6cae4cb84',array[
        array[$before$  where v_candidate.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer;$before$,
              $after$  where v_candidate.latest_pve_combat_power >= nullif(mode->>'minCombatPower', '')::integer;$after$],
        array[$before$        'minItemLevel', nullif(mode->>'minItemLevel', '')::integer,$before$,
              $after$        'minCombatPower', nullif(mode->>'minCombatPower', '')::integer,$after$],
        array[$before$      'message', '현재 아이템레벨로는 이 성역에 입장할 수 없습니다.'$before$,
              $after$      'message', '현재 전투력으로는 이 성역에 입장할 수 없습니다.'$after$],
        array[$before$      'code', 'ITEM_LEVEL_NOT_ELIGIBLE',$before$,
              $after$      'code', 'COMBAT_POWER_NOT_ELIGIBLE',$after$]
    ]),
    ('public.kinojo_sanctuary_support_request_submit_v316', '2721e2ab747a791362aafc6c7fe6827a', 'c6564f00813042572cb2442baf1b7e80',array[
        array[$before$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_item_level>=nullif(mode->>'minItemLevel','')::integer) then$before$,
              $after$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_combat_power>=nullif(mode->>'minCombatPower','')::integer) then$after$],
        array[$before$    return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','현재 아이템레벨로 지원할 수 없는 성역입니다.');$before$,
              $after$    return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','현재 전투력으로 지원할 수 없는 성역입니다.');$after$]
    ]),
    ('private.kinojo_sm_character_eligible_v452', 'e46c70f6184977703db3278834e0bb2e', '27e0b8b6309ed046c436dfd3adb09504',array[
        array[$before$      and (p_minimum_item_level is null or character.latest_pve_item_level >= p_minimum_item_level)$before$,
              $after$      and (p_minimum_item_level is null or character.latest_pve_combat_power >= p_minimum_item_level)$after$]
    ]),
    ('private.kinojo_sm_min_item_level_v452', 'aa00e84619aaa7a38030fb89b3e41700', '04c922262691996d606f2884cf61adab',array[
        array[$before$  select nullif(mode->>'minItemLevel', '')::integer$before$,
              $after$  select nullif(mode->>'minCombatPower', '')::integer$after$]
    ]),
    ('private.kinojo_sm_support_characters_v452', 'dc7b0176552d7465fa5186fd0343106e', 'b372e47637613ff3fd9c85200811367c',array[
        array[$before$      and (v_minimum is null or character.latest_pve_item_level >= v_minimum);$before$,
              $after$      and (v_minimum is null or character.latest_pve_combat_power >= v_minimum);$after$],
        array[$before$    if v_minimum is null or v_item_level >= v_minimum then$before$,
              $after$    if private.kinojo_sm_character_eligible_v452(v_character_id, v_minimum) then$after$],
        array[$before$    'minimumItemLevel', v_minimum,$before$,
              $after$    'minimumCombatPower', v_minimum,$after$],
        array[$before$      v_characters := v_characters || jsonb_build_array(v_character || jsonb_build_object('itemLevel', v_item_level));$before$,
              $after$      v_characters := v_characters || jsonb_build_array(v_character || jsonb_build_object('itemLevel', v_item_level, 'power', (select latest_pve_combat_power from public.character_master where id=v_character_id)));$after$]
    ]),
    ('private.kinojo_sm_enrich_team_v452', '66ecd299383def9ac608e2b5ea7ae2ee', '65103d8f378ff7438c577b6474e22a3b',array[
        array[$before$      'minimumItemLevel', v_team.minimum_item_level$before$,
              $after$      'minimumCombatPower', v_team.minimum_item_level$after$]
    ]),
    ('private.kinojo_sm_support_payload_v452', '69349ab0875122ba2979cf8ffc79c09b', 'db490051bb02b8a2758d29bc42980ad1',array[
        array[$before$      if v_character_id is null then raise exception '해당 성역 아이템레벨을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001'; end if;$before$,
              $after$      if v_character_id is null then raise exception '해당 성역 전투력을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$        raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 성역 전투력을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$        and (v_minimum is null or character.latest_pve_item_level >= v_minimum)$before$,
              $after$        and (v_minimum is null or character.latest_pve_combat_power >= v_minimum)$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v452', '71aa8f6059c16de15f924accc08198b3', '4bacc08328a996534031ebac99cd6da8',array[
        array[$before$    and (v_minimum is null or character.latest_pve_item_level >= v_minimum);$before$,
              $after$    and (v_minimum is null or character.latest_pve_combat_power >= v_minimum);$after$],
        array[$before$    'minimumItemLevel', v_minimum,$before$,
              $after$    'minimumCombatPower', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_balance_proposal_v452', 'f5cd9a6bc11e6f619f168e042fc10d88', 'b15cca8bec59cb57e132ad408136327a',array[
        array[$before$  ) then raise exception '아이템레벨 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '전투력 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001'; end if;$after$]
    ]),
    ('private.kinojo_sm_balance_layout_v554', '9073caa98b01e936c267b30ecbcef225', '5c9eb30b3c0216faf95470b23ff761c9',array[
        array[$before$     OR coalesce((people[i]->>'itemLevel')::int,0)<coalesce((slots[pick]->>'minimum')::int,0) THEN$before$,
              $after$     OR coalesce((people[i]->>'power')::int,0)<coalesce((slots[pick]->>'minimum')::int,0) THEN$after$],
        array[$before$   AND coalesce((people[person]->>'itemLevel')::int,0)>=coalesce((slots[x]->>'minimum')::int,0)$before$,
              $after$   AND coalesce((people[person]->>'power')::int,0)>=coalesce((slots[x]->>'minimum')::int,0)$after$],
        array[$before$    RAISE EXCEPTION '잠금된 캐릭터의 클래스·아이템레벨·위치를 확인해 주세요.' USING ERRCODE='22023';END IF;$before$,
              $after$    RAISE EXCEPTION '잠금된 캐릭터의 클래스·전투력·위치를 확인해 주세요.' USING ERRCODE='22023';END IF;$after$]
    ]),
    ('private.kinojo_sm_assert_layout_v554', '8599764de1c73b5484ffc7d1a2eecea8', '34ed6a87f2bb55e1b8254b71c6056f1c',array[
        array[$before$    OR coalesce((s.guest_snapshot->>'itemLevel')::int,0)<private.kinojo_sm_force_min_item_level_v454(s.force_id))) THEN$before$,
              $after$    OR coalesce((s.guest_snapshot->>'power')::int,0)<private.kinojo_sm_force_min_item_level_v454(s.force_id))) THEN$after$],
        array[$before$  RAISE EXCEPTION '게스트의 클래스·아이템레벨이 해당 자리의 조건을 충족하지 않습니다.' USING ERRCODE='22023';END IF;$before$,
              $after$  RAISE EXCEPTION '게스트의 클래스·전투력이 해당 자리의 조건을 충족하지 않습니다.' USING ERRCODE='22023';END IF;$after$]
    ]),
    ('public.kinojo_sanctuary_management_public_bootstrap_v456', '3c41d4b6f38624f6a7972b261f068bc8', '8cca144101ce5d8653aff56c6fbae424',array[
        array[$before$      'sanctuaries', private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries')$before$,
              $after$      'entryCatalog', (select jsonb_agg(jsonb_build_object('category',category,'name',name,'level',min_level,'power',min_combat_power,'tier',tier,'mode',mode_label) order by position) from private.content_entry_requirements), 'sanctuaries', private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries')$after$]
    ]),
    ('public.kinojo_sanctuary_management_bootstrap_v456', '09da624563abd7d1f2cb9b0849787968', '921598704083e75f12713decfc80dc35',array[
        array[$before$      'sanctuaries',private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries'),$before$,
              $after$      'entryCatalog', (select jsonb_agg(jsonb_build_object('category',category,'name',name,'level',min_level,'power',min_combat_power,'tier',tier,'mode',mode_label) order by position) from private.content_entry_requirements), 'sanctuaries',private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries'),$after$]
    ])
  ) patch(routine, original_hash, result_hash, lines)
  loop
    select p.oid, pg_get_functiondef(p.oid), p.prosrc into strict fn, definition, body
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname||'.'||p.proname=target.routine;
    if md5(body)<>target.original_hash then raise exception 'Definition changed: %', target.routine; end if;
    foreach pair slice 1 in array target.lines loop
      definition := replace(definition, chr(10)||pair[1]||chr(10), chr(10)||pair[2]||chr(10));
    end loop;
    execute definition;
    if (select md5(prosrc) from pg_proc where oid=fn) is distinct from target.result_hash then
      raise exception 'Replacement mismatch: %', target.routine;
    end if;
  end loop;
end
$upgrade$;
commit;
