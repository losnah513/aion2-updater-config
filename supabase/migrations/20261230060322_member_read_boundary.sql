-- Apply only after the member-read, profile and sanctuary Edge deployments and new web clients.
-- The migration runner owns the transaction. Existing overloads include legacy projections.
set local lock_timeout = '3s';
do $seal$
declare
  f record;
  names constant text[] := array[
    'kinojo_web_get_dashboard',
    'kinojo_web_get_hall_ranking_view',
    'kinojo_web_get_hof_display_v296',
    'kinojo_web_get_hof_display_v301',
    'kinojo_web_get_hof_family_rankings_v541',
    'kinojo_web_get_hof_summary',
    'kinojo_web_get_legion_ranking',
    'kinojo_web_get_legion_tree',
    'kinojo_web_get_my_hof_ranking',
    'kinojo_web_get_my_hof_ranking_v319',
    'kinojo_web_get_my_hof_ranking_v329',
    'kinojo_web_get_my_sanctuary_schedule',
    'kinojo_web_get_my_sanctuary_topbar',
    'kinojo_web_get_ranking',
    'kinojo_web_get_sanctuary',
    'kinojo_web_get_sanctuary_master',
    'kinojo_web_get_sanctuary_operation_overview',
    'kinojo_web_get_sanctuary_operation_overview_member_251',
    'kinojo_web_get_sanctuary_schedule_calendar',
    'kinojo_web_get_sanctuary_schedule_calendar_262',
    'kinojo_web_get_sanctuary_schedule_day',
    'kinojo_web_get_sanctuary_schedule_day_262',
    'kinojo_web_get_sanctuary_schedule_month',
    'kinojo_web_get_sanctuary_schedule_range',
    'kinojo_web_get_sanctuary_schedule_week',
    'kinojo_web_get_sanctuary_team_day',
    'kinojo_web_get_sanctuary_v2',
    'kinojo_web_get_sanctuary_v317',
    'kinojo_web_get_sanctuary_v374',
    'kinojo_web_get_sanctuary_v376',
    'kinojo_web_get_sanctuary_waitlist_recommendations_v315',
    'kinojo_web_get_sanctuary_waitlist_recommendations_v317',
    'kinojo_web_get_sanctuary_waitlist_recommendations_v318',
    'kinojo_web_get_sanctuary_waitlist_v315',
    'kinojo_web_legion_tree_server_reference_v372',
    'kinojo_web_roster_family_v465',
    'kinojo_web_roster_images_v467',
    'kinojo_web_roster_list_v465',
    'kinojo_web_character_summary_v548',
    'kinojo_web_character_profile_effective_v342',
    'kinojo_character_daevanion_detail_v307',
    'kinojo_character_skill_overview_v415',
    'kinojo_character_equipped_titles_v466',
    'kinojo_character_skill_overview_v304',
    'kinojo_character_skill_overview_v305',
    'kinojo_character_daevanion_detail_v306'
  ];
begin
  for f in
    select p.oid, p.proname, pg_catalog.oidvectortypes(p.proargtypes) as args
    from pg_catalog.pg_proc p
    where p.pronamespace='public'::regnamespace and p.prokind='f'
      and p.proname::text=any(names)
  loop
    execute format('revoke execute on function public.%I(%s) from public, anon, authenticated',f.proname,f.args);
    execute format('grant execute on function public.%I(%s) to service_role',f.proname,f.args);
    if has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') then
      raise exception 'Residual inherited read privilege for %',f.proname;
    end if;
  end loop;
end
$seal$;

-- Keep the app signup contract, without disclosing an alternate character's owner.
create or replace function public.kinojo_web_lookup_main_character_v544(
  p_name text,p_server_id integer default null
) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,public
set statement_timeout='2s' set lock_timeout='250ms'
as $function$
declare v_name text:=btrim(coalesce(p_name,''));v_count integer;
  v_character public.character_master%rowtype;v_server_name text;v_is_main boolean;
begin
  if v_name='' or char_length(v_name)>80 or (p_server_id is not null and p_server_id<=0) then
    return jsonb_build_object('ok',false,'code','CHARACTER_INPUT_INVALID','message','캐릭터 이름과 서버를 확인해 주세요.');
  end if;
  select count(*) into v_count from public.character_master c
  where coalesce(c.is_active,true) and not coalesce(c.visibility_excluded,false)
    and coalesce(c.status,'OK') not in ('DELETED','INACTIVE')
    and public.kinojo_normalize_character_name(c.character_name)=public.kinojo_normalize_character_name(v_name)
    and (p_server_id is null or c.server_id=p_server_id);
  if v_count>1 then
    return jsonb_build_object('ok',false,'code','CHARACTER_AMBIGUOUS','message','같은 이름의 캐릭터가 있습니다. 이름 뒤에 [서버]를 지정해 주세요.');
  end if;
  if v_count=1 then
    select * into strict v_character from public.character_master c
    where coalesce(c.is_active,true) and not coalesce(c.visibility_excluded,false)
      and coalesce(c.status,'OK') not in ('DELETED','INACTIVE')
      and public.kinojo_normalize_character_name(c.character_name)=public.kinojo_normalize_character_name(v_name)
      and (p_server_id is null or c.server_id=p_server_id);
    v_is_main:=coalesce(v_character.is_main,false)
      and coalesce(v_character.main_character_id,v_character.id)=v_character.id;
    if not v_is_main then
      return jsonb_build_object('ok',false,'code','MAIN_CHARACTER_REQUIRED',
        'message','메인 캐릭터만 코드 발급이 가능합니다.');
    end if;
    return jsonb_build_object('ok',true,
      'message',null,
      'character',jsonb_build_object('characterName',v_character.character_name,
        'mainCharacter',v_character.character_name,
        'className',coalesce(v_character.class_name,''),'serverId',v_character.server_id::text,
        'serverName',coalesce(v_character.server_name,''),'role','MEMBER'));
  end if;
  select server_name into v_server_name from public.server_master where server_id=coalesce(p_server_id,2002);
  return jsonb_build_object('ok',true,'pendingCharacterMaster',true,
    'character',jsonb_build_object('characterName',v_name,'mainCharacter',v_name,
      'className','클래스 미확인','serverId',coalesce(p_server_id,2002)::text,
      'serverName',coalesce(v_server_name,''),'role','MEMBER'));
end;
$function$;
revoke execute on function public.kinojo_web_lookup_main_character_v544(text,integer) from public;
grant execute on function public.kinojo_web_lookup_main_character_v544(text,integer) to anon,authenticated,service_role;

-- Only the profile bucket changes. The soundtrack and app assets remain untouched.
update storage.buckets set public=false where id='kinojo-member-profile' and public;
drop policy if exists kinojo_profile_server_reads on storage.objects;
create policy kinojo_profile_server_reads on storage.objects as restrictive
  for select to anon, authenticated using (bucket_id <> 'kinojo-member-profile');
notify pgrst, 'reload schema';
