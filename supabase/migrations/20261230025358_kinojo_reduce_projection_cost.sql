-- KINOJO server projections. Keep the existing identities and EXECUTE ACLs.
set local lock_timeout = '1s';
do $guard$
begin
  if to_regprocedure('private.kinojo_sm_support_characters_v436(bigint,bigint)') is null
    or to_regprocedure('public.kinojo_hof_profile_rehydrate_v348(jsonb,integer)') is null
    or to_regprocedure('public.kinojo_web_get_my_sanctuary_schedule(text,timestamptz)') is null
    or to_regprocedure('private.kinojo_ranking_snapshot_page_v398(bigint,boolean,boolean,text,integer,integer,text,text)') is null then
    raise exception 'Projection baseline missing';
  end if;
end;
$guard$;

CREATE OR REPLACE FUNCTION private.kinojo_sm_support_characters_v436(p_team_id bigint, p_actor_member_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare
  v_team private.sanctuary_management_teams_v412%rowtype;
  v_list jsonb;
  v_character jsonb;
  v_character_id bigint;
  v_root_id bigint;
  v_conflicts jsonb;
  -- The team and actor are fixed for this call. Alts share the same root.
  v_by_root jsonb := '{}'::jsonb;
  v_used boolean;
  v_available_force_ids jsonb;
  v_characters jsonb := '[]'::jsonb;
  v_disabled_code text;
  v_disabled_message text;
begin
  select * into v_team
    from private.sanctuary_management_teams_v412
   where team_id = p_team_id;
  if v_team.team_id is null or v_team.team_mode <> 'PARTICIPATION' then
    return jsonb_build_object('ownerResolved', false, 'code', 'TEAM_NOT_PARTICIPATION', 'candidateCount', 0, 'characters', '[]'::jsonb);
  end if;

  v_list := public.kinojo_member_character_list_v334(p_actor_member_id);
  if coalesce((v_list->>'ok')::boolean, false) is not true
     or coalesce((v_list->>'ownerResolved')::boolean, false) is not true then
    return jsonb_build_object(
      'ownerResolved', false,
      'code', coalesce(nullif(v_list->>'code', ''), 'SUPPORT_OWNER_NOT_RESOLVED'),
      'candidateCount', 0,
      'characters', '[]'::jsonb
    );
  end if;

  for v_character in
    select character_item
      from jsonb_array_elements(coalesce(v_list->'characters', '[]'::jsonb))
        with ordinality as character_list(character_item, character_order)
     order by character_order
  loop
    v_character_id := nullif(v_character->>'characterId', '')::bigint;
    if v_character_id is null then
      continue;
    end if;
    v_root_id := coalesce(nullif(v_character->>'mainCharacterId', '')::bigint, v_character_id);
    v_conflicts := v_by_root -> v_root_id::text;
    if v_conflicts is null then
      v_conflicts := private.kinojo_sm_conflicts_for_participant_v412(p_team_id, p_actor_member_id, v_root_id);
      v_by_root := v_by_root || jsonb_build_object(v_root_id::text, v_conflicts);
    end if;
    select exists(
      select 1 from private.sanctuary_management_slots_v412 s
       where s.team_id = p_team_id and s.character_id = v_character_id
    ) into v_used;

    select coalesce(jsonb_agg(f.force_id order by f.force_no), '[]'::jsonb)
      into v_available_force_ids
      from private.sanctuary_management_forces_v412 f
     where f.team_id = p_team_id
       and v_team.status in ('ACTIVE', 'FULL')
       and f.status = 'OPEN'
       and not v_used
       and jsonb_array_length(v_conflicts) = 0
       and exists(
         select 1 from private.sanctuary_management_slots_v412 s
          where s.force_id = f.force_id and s.character_id is null
       )
       and not exists(
         select 1 from private.sanctuary_management_slots_v412 s
          where s.force_id = f.force_id and s.owner_member_id = p_actor_member_id and s.character_id is not null
       )
       and not exists(
         select 1
           from private.sanctuary_management_support_items_v412 i
           join private.sanctuary_management_support_batches_v412 b on b.support_batch_id = i.support_batch_id
          where b.team_id = p_team_id
            and b.requester_member_id = p_actor_member_id
            and i.force_id = f.force_id
            and i.status = 'PENDING'
       );

    v_disabled_code := null;
    v_disabled_message := null;
    if v_team.status not in ('ACTIVE', 'FULL') then
      v_disabled_code := 'TEAM_NOT_ACTIVE';
      v_disabled_message := '아직 지원할 수 없는 팀입니다.';
    elsif v_used then
      v_disabled_code := 'CHARACTER_ALREADY_IN_TEAM';
      v_disabled_message := '이 캐릭터는 이미 같은 팀의 다른 포스에 참여하고 있습니다.';
    elsif jsonb_array_length(v_conflicts) > 0 then
      v_disabled_code := 'SCHEDULE_CONFLICT';
      v_disabled_message := v_conflicts->0->>'message';
    elsif jsonb_array_length(v_available_force_ids) = 0 then
      v_disabled_code := 'NO_AVAILABLE_FORCE';
      v_disabled_message := '이 캐릭터로 지원할 수 있는 포스가 없습니다.';
    end if;

    v_characters := v_characters || jsonb_build_array(jsonb_build_object(
      'characterId', v_character_id,
      'characterName', v_character->>'characterName',
      'serverId', nullif(v_character->>'serverId', '')::integer,
      'serverName', v_character->>'serverName',
      'className', v_character->>'className',
      'profileImageUrl', v_character->>'officialProfileImageUrl',
      'isMain', coalesce((v_character->>'isMain')::boolean, false),
      'relation', case when coalesce((v_character->>'isMain')::boolean, false) then 'MAIN' else 'ALT' end,
      'mainCharacterId', v_root_id,
      'availableForceIds', v_available_force_ids,
      'disabledCode', v_disabled_code,
      'disabledMessage', v_disabled_message,
      'conflicts', v_conflicts
    ));
  end loop;

  return jsonb_build_object(
    'ownerResolved', true,
    'code', 'READY',
    'candidateCount', jsonb_array_length(v_characters),
    'characters', v_characters
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.kinojo_hof_profile_rehydrate_v348(p_value jsonb, p_depth integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare
  v_kind text;
  v_result jsonb;
  v_key text;
  v_child jsonb;
  v_character_id bigint;
  v_effective jsonb;
begin
  if p_value is null then
    return null;
  end if;

  if coalesce(p_depth,0) > 12 then
    return p_value;
  end if;

  v_kind := jsonb_typeof(p_value);

  if v_kind = 'array' then
    select coalesce(
      jsonb_agg(public.kinojo_hof_profile_rehydrate_v348(x.value, coalesce(p_depth,0)+1) order by x.ordinality),
      '[]'::jsonb
    )
      into v_result
      from jsonb_array_elements(p_value) with ordinality as x(value, ordinality);
    return v_result;
  end if;

  if v_kind <> 'object' then
    return p_value;
  end if;

  -- Scalar values are already in final form. Recurse only into containers.
  v_result := p_value;
  for v_key,v_child in
    select e.key,e.value from jsonb_each(p_value) e
     where jsonb_typeof(e.value) in ('object','array')
  loop
    v_result := v_result || jsonb_build_object(
      v_key,
      public.kinojo_hof_profile_rehydrate_v348(v_child, coalesce(p_depth,0)+1)
    );
  end loop;

  begin
    v_character_id := nullif(coalesce(v_result->>'characterId', v_result->>'character_id', ''), '')::bigint;
  exception when others then
    v_character_id := null;
  end;

  if v_character_id is null then
    return v_result;
  end if;

  v_effective := public.kinojo_web_character_profile_effective_v342(v_character_id);
  if coalesce(v_effective->>'ok','false') = 'true' then
    return v_result || jsonb_build_object(
      'profileImageUrl', coalesce(v_effective->>'profileImageUrl',''),
      'profileImageSource', coalesce(v_effective->>'profileImageSource','OFFICIAL'),
      'profileImageContract', coalesce(v_effective->>'databaseContract','342'),
      'profileImageResolved', true,
      'hasProfileOverride', coalesce((v_effective->>'hasOverride')::boolean,false),
      'hofLiveProfileContract', '348'
    );
  end if;

  return v_result || jsonb_build_object(
    'profileImageUrl','',
    'profileImageSource','UNAVAILABLE',
    'profileImageContract','342',
    'profileImageResolved',false,
    'hasProfileOverride',false,
    'hofLiveProfileContract','348'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.kinojo_web_get_my_sanctuary_schedule(p_pass_key text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_context jsonb;
  v_member_id bigint;
  v_main_name text;
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_today_items jsonb;
  v_confirmed_items jsonb;
  v_response_items jsonb;
begin
  v_context := public.kinojo_sanctuary_member_context(p_pass_key);
  v_member_id := (v_context->>'id')::bigint;
  v_main_name := v_context->>'mainCharacterName';

  -- Resolve the member as before. No list can contain a past date.
  if not exists (select 1 from public.sanctuary_schedules where target_date >= v_today) then
    v_today_items := '[]'::jsonb;
    v_confirmed_items := '[]'::jsonb;
    v_response_items := '[]'::jsonb;
  else
  with memberships as (
    select m.sanctuary_code, m.operating_team_no
    from public.kinojo_sanctuary_team_members_v229 m
    where m.member_key = public.kinojo_normalize_character_name(v_main_name)
  ), targets as (
    select distinct s.id, s.target_date, s.starts_at, s.ends_at, s.status
    from public.sanctuary_schedules s
    join public.sanctuary_schedule_teams st on st.schedule_id = s.id
    join memberships mm
      on mm.sanctuary_code = s.sanctuary_code
     and mm.operating_team_no = st.operating_team_no
  )
  select coalesce(jsonb_agg(public.kinojo_sanctuary_schedule_payload(t.id, p_pass_key)
    order by t.starts_at nulls last, t.id), '[]'::jsonb)
  into v_today_items
  from targets t
  where t.target_date = v_today
    and public.kinojo_sanctuary_effective_status(t.status, t.starts_at, t.ends_at, p_now) = 'confirmed'
    and coalesce(t.ends_at, t.starts_at + interval '3 hours', p_now + interval '1 second') > p_now;

  with memberships as (
    select m.sanctuary_code, m.operating_team_no
    from public.kinojo_sanctuary_team_members_v229 m
    where m.member_key = public.kinojo_normalize_character_name(v_main_name)
  ), targets as (
    select distinct s.id, s.target_date, s.starts_at, s.ends_at, s.status
    from public.sanctuary_schedules s
    join public.sanctuary_schedule_teams st on st.schedule_id = s.id
    join memberships mm
      on mm.sanctuary_code = s.sanctuary_code
     and mm.operating_team_no = st.operating_team_no
  )
  select coalesce(jsonb_agg(public.kinojo_sanctuary_schedule_payload(t.id, p_pass_key)
    order by t.starts_at nulls last, t.target_date, t.id), '[]'::jsonb)
  into v_confirmed_items
  from targets t
  where public.kinojo_sanctuary_effective_status(t.status, t.starts_at, t.ends_at, p_now) = 'confirmed'
    and t.target_date >= v_today
    and coalesce(t.ends_at, t.starts_at + interval '3 hours', p_now + interval '1 second') > p_now;

  with memberships as (
    select m.sanctuary_code, m.operating_team_no
    from public.kinojo_sanctuary_team_members_v229 m
    where m.member_key = public.kinojo_normalize_character_name(v_main_name)
  ), targets as (
    select distinct s.id, s.sanctuary_code, s.target_date, s.starts_at, s.ends_at, s.status
    from public.sanctuary_schedules s
    join public.sanctuary_schedule_teams st on st.schedule_id = s.id
    join memberships mm
      on mm.sanctuary_code = s.sanctuary_code
     and mm.operating_team_no = st.operating_team_no
    where s.target_date >= v_today
      and public.kinojo_sanctuary_effective_status(s.status, s.starts_at, s.ends_at, p_now)
          in ('survey', 'coordinating')
  )
  select coalesce(jsonb_agg(public.kinojo_sanctuary_schedule_payload(t.id, p_pass_key)
    order by t.target_date, t.starts_at nulls last, t.id), '[]'::jsonb)
  into v_response_items
  from targets t
  where not exists(
    select 1
    from public.sanctuary_availability a
    where a.member_id = v_member_id
      and a.sanctuary_code = t.sanctuary_code
      and a.target_date = t.target_date
      and (a.schedule_id = t.id or a.schedule_id is null)
  );

  end if;

  return jsonb_build_object(
    'ok', true,
    'member', v_context,
    'today', v_today_items,
    'confirmed', v_confirmed_items,
    'responseRequired', v_response_items,
    'priority', case
      when jsonb_array_length(v_today_items) > 0 then 'today'
      when jsonb_array_length(v_confirmed_items) > 0 then 'confirmed'
      when jsonb_array_length(v_response_items) > 0 then 'response_required'
      else 'none'
    end,
    'generatedAt', p_now
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.kinojo_ranking_snapshot_page_v398(p_snapshot_id bigint, p_include_subs boolean, p_include_all_legions boolean, p_rank_mode text, p_page integer, p_page_size integer, p_class_name text, p_search text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '1s'
 SET lock_timeout TO '250ms'
AS $function$
begin
  -- Unfiltered ranks have already been published. Keep the live image
  -- projection, but only for rows on the requested page.
  if p_class_name = '전체' then
    return (
      with matches as materialized (
        select i.rank_no, i.item
        from private.kinojo_ranking_snapshot_items_v390 i
        where i.snapshot_id = p_snapshot_id
          and i.include_subs = coalesce(p_include_subs, false)
          and i.include_all_legions = coalesce(p_include_all_legions, false)
          and i.rank_mode = case when p_rank_mode = 'PVP' then 'PVP' else 'PVE' end
          and (p_search = '' or position(lower(p_search) in i.search_text) > 0)
      ), page_rows as (
        select * from matches order by rank_no
        offset ((p_page - 1) * p_page_size) limit p_page_size
      )
      select jsonb_build_object(
        'total', (select count(*)::integer from matches),
        'items', coalesce(jsonb_agg(public.kinojo_legion_ranking_item_v344(item)
                         order by rank_no), '[]'::jsonb)
      ) from page_rows
    );
  end if;

  return (
  with all_characters as (
    select distinct on (i.server_id, i.character_name)
      i.server_id,
      i.character_name,
      nullif(i.item ->> case when p_rank_mode = 'PVP'
        then 'previous_pvp_power' else 'previous_pve_power' end, '')::numeric as previous_power,
      coalesce((i.item ->> 'is_main')::boolean, false) as is_main
    from private.kinojo_ranking_snapshot_items_v390 i
    where i.snapshot_id = p_snapshot_id
      and i.include_subs = coalesce(p_include_subs, false)
      and i.include_all_legions = coalesce(p_include_all_legions, false)
      and (
        p_class_name = '전체'
        or coalesce(nullif(i.class_name, ''), '직업 미확인') = p_class_name
      )
    order by i.server_id, i.character_name,
      case when i.rank_mode = case when p_rank_mode = 'PVP' then 'PVP' else 'PVE' end then 0 else 1 end,
      i.rank_no
  ),
  source_rows as (
    select
      i.rank_no as stored_rank_no,
      i.server_id,
      i.character_name,
      i.item
    from private.kinojo_ranking_snapshot_items_v390 i
    where i.snapshot_id = p_snapshot_id
      and i.include_subs = coalesce(p_include_subs, false)
      and i.include_all_legions = coalesce(p_include_all_legions, false)
      and i.rank_mode = case when p_rank_mode = 'PVP' then 'PVP' else 'PVE' end
      and (
        p_class_name = '전체'
        or coalesce(nullif(i.class_name, ''), '직업 미확인') = p_class_name
      )
  ),
  previous_ranked as (
    select
      c.server_id,
      c.character_name,
      row_number() over (
        order by c.previous_power desc nulls last,
                 c.is_main desc,
                 c.character_name asc
      )::integer as previous_rank_no
    from all_characters c
    where coalesce(c.previous_power, 0) > 0
  ),
  class_ranked as (
    select
      s.*,
      row_number() over (order by s.stored_rank_no)::integer as scoped_rank_no,
      count(*) over ()::integer as scoped_rank_total,
      p.previous_rank_no as recomputed_previous_rank_no
    from source_rows s
    left join previous_ranked p
      on p.server_id is not distinct from s.server_id
     and p.character_name = s.character_name
  ),
  decorated as (
    select
      r.stored_rank_no,
      r.scoped_rank_no,
      case when p_class_name = '전체' then r.item else
        r.item || jsonb_build_object(
          'rank_no', r.scoped_rank_no,
          'rank_total', r.scoped_rank_total,
          'previous_rank_no', r.recomputed_previous_rank_no,
          'rank_change', case when r.recomputed_previous_rank_no is null then null
            else r.recomputed_previous_rank_no - r.scoped_rank_no end,
          'rank_change_status', case
            when r.recomputed_previous_rank_no is null then 'NEW'
            when r.recomputed_previous_rank_no - r.scoped_rank_no > 0 then 'UP'
            when r.recomputed_previous_rank_no - r.scoped_rank_no < 0 then 'DOWN'
            else 'SAME'
          end
        )
      end as item
    from class_ranked r
  ),
  searched as (
    select d.*
    from decorated d
    join private.kinojo_ranking_snapshot_items_v390 i
      on i.snapshot_id = p_snapshot_id
     and i.include_subs = coalesce(p_include_subs, false)
     and i.include_all_legions = coalesce(p_include_all_legions, false)
     and i.rank_mode = case when p_rank_mode = 'PVP' then 'PVP' else 'PVE' end
     and i.rank_no = d.stored_rank_no
    where p_search = '' or position(lower(p_search) in i.search_text) > 0
  ),
  paged as (
    select s.*
    from searched s
    order by s.scoped_rank_no
    offset ((p_page - 1) * p_page_size)
    limit p_page_size
  )
  select jsonb_build_object(
    'total', (select count(*)::integer from searched),
    'items', coalesce(
      (
        select jsonb_agg(
          public.kinojo_legion_ranking_item_v344(p.item)
          order by p.scoped_rank_no
        )
        from paged p
      ),
      '[]'::jsonb
    )
  ));
end;
$function$;

-- Normalize only active canonical mains at write time. Do not enforce uniqueness:
-- duplicate owner names must still produce OWNER_AMBIGUOUS.
create index idx_kinojo_active_main_name_folded
  on public.character_master (lower(public.kinojo_normalize_character_name(character_name)), id)
  where coalesce(is_active, false) is true
    and coalesce(visibility_excluded, false) is false
    and coalesce(status, 'OK') <> 'DELETED'
    and coalesce(is_main, false) is true
    and main_character_id = id;
