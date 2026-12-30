set local lock_timeout = '1s';
do $guard$
begin
  if to_regprocedure('private.kinojo_hof_family_rows_v541(boolean)') is null
     or to_regprocedure('public.kinojo_sanctuary_management_bootstrap_v446(text)') is null then
    raise exception 'Missing projection functions';
  end if;
end;
$guard$;

CREATE OR REPLACE FUNCTION private.kinojo_hof_family_rows_v541(p_all boolean)
 RETURNS TABLE(character_id bigint, character_name text, server_id bigint, family_power bigint, alt_count integer, family_count integer, known_power_count integer, power_rank bigint, alt_rank bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
-- A visible main always wins its own lookup. An active main referenced
-- by id takes precedence over every name match, even on another server.
-- Retain the canonical lateral lookup for missing or invalid references.
with active as materialized (
 select id,character_name,server_id,coalesce(is_main,false) is_main,
        coalesce(visibility_excluded,false) hidden,main_character_id,
        legion_name,latest_pve_combat_power
 from public.character_master
 where coalesce(is_active,true) and coalesce(status,'OK') <> 'DELETED'
), scope as materialized (
 select c.id character_id,c.character_name,c.server_id,c.is_main,
        c.latest_pve_combat_power,
        case when c.is_main then public.kinojo_is_default_ranking_legion(c.legion_name) end is_default_ranking_legion,
        case when c.is_main then c.id when m.id is not null then m.id
             else (select s.ranking_owner_character_id from public.v_kinojo_ranking_character_scope_v296 s
                   where s.character_id=c.id) end ranking_owner_character_id
 from active c left join active m on m.id=c.main_character_id and m.is_main
 where not c.hidden
), totals as (
 select root.character_id::bigint,root.character_name::text,root.server_id::bigint,
 sum(case when member.latest_pve_combat_power>0 then member.latest_pve_combat_power::bigint else 0 end)::bigint family_power,
 count(*) filter(where member.character_id<>root.character_id)::integer alt_count,
 count(*)::integer family_count,count(*) filter(where member.latest_pve_combat_power>0)::integer known_power_count
 from scope root join scope member on member.ranking_owner_character_id=root.character_id
 where root.is_main is true and(coalesce(p_all,false) or root.is_default_ranking_legion is true)
 group by root.character_id,root.character_name,root.server_id
), ranked as (
 select *,row_number() over(order by (known_power_count>0) desc,family_power desc,character_name,server_id,character_id) pr,
 row_number() over(order by alt_count desc,character_name,server_id,character_id) ar from totals
)
select character_id,character_name,server_id,family_power,alt_count,family_count,known_power_count,case when known_power_count>0 then pr end,ar from ranked;
$function$
;

CREATE OR REPLACE FUNCTION public.kinojo_sanctuary_management_bootstrap_v446(p_credential text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  -- The three JSON projections must share one authenticated bootstrap.
  with source as materialized (
    select public.kinojo_sanctuary_management_bootstrap_v445(p_credential) base
  )
  select (base-'notificationPolicy'-'transitionReview'-'composerCharacters')||jsonb_build_object(
    'apiVersion',1.8,'schemaVersion',446,'databaseContract',446,
    'notificationPolicy',coalesce(base->'notificationPolicy','{}'::jsonb)||jsonb_build_object('pilotOnly',false),
    'composerCharacters',private.kinojo_sm_composer_characters_v446(p_credential),
    'transitionReview',coalesce(base->'transitionReview','{}'::jsonb)||coalesce((
      select jsonb_build_object('executed',state in('EXECUTED','SYNC_STOPPED','OPEN','COMPLETE'),'completed',state='COMPLETE','runId',run_id,'stage7State',state)
      from private.sanctuary_management_stage7_runs_v446 order by run_id desc limit 1
    ),jsonb_build_object('executed',false,'completed',false,'stage7State','NOT_STARTED'))
  ) from source
$function$
;
