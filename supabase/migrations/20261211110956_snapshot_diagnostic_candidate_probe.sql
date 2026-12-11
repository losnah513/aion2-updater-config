-- Bound v508's workset without changing retention decisions or touching application rows.
-- The index contains potentially pending rows even before their 24-hour cutoff.
begin;
set local lock_timeout='1s';
set local statement_timeout='30s';

-- Use built-in operators so writes through existing roles do not require private function EXECUTE.
create index idx_lookup_snapshot_pending_diagnostic_v508
on public.lookup_snapshots (id)
where status='OK'
  and (retained_parser_stats_v504 is null
    or (retained_parser_stats_v504->>'characterName'=character_name
      and (CASE WHEN jsonb_typeof(retained_parser_stats_v504->'stats')='object' THEN
       ((retained_parser_stats_v504->'stats') ?| array['equipmentNames','abyssEquipmentNames'])
       OR CASE WHEN jsonb_typeof(retained_parser_stats_v504#>'{stats,gearEvidence}')='object' THEN
         ((retained_parser_stats_v504#>'{stats,gearEvidence}') - array[
           'gearReasonCode','visibleEquipmentSlotCount','populatedEquipmentSlotCount',
           'namedEquipmentSlotCount','abyssEquipmentSlotCount','gearType','detectedGearType',
           'gearParseStatus']) <> '{}'::jsonb
       ELSE false END
     ELSE false END)));

CREATE OR REPLACE FUNCTION private.kinojo_snapshot_diagnostic_candidates_v508(p_after_id bigint DEFAULT 0, p_limit integer DEFAULT 2000)
 RETURNS TABLE(id bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
WITH protected AS MATERIALIZED (
SELECT s.id FROM public.character_master m JOIN public.lookup_snapshots s ON s.snapshot_uid=m.latest_snapshot_uid
UNION SELECT legion_source_snapshot_id FROM public.character_master WHERE legion_source_snapshot_id IS NOT NULL
UNION SELECT snapshot_id FROM public.character_skill_current_state WHERE snapshot_id IS NOT NULL
UNION SELECT snapshot_id FROM public.character_stat_sources WHERE snapshot_id IS NOT NULL
UNION SELECT s.id FROM public.lookup_snapshots s JOIN private.character_snapshot_requests r ON r.snapshot_id::text=s.id::text
UNION SELECT p.source_snapshot_id FROM public.character_master m JOIN public.extension_character_payloads p ON p.id IN (m.latest_payload_id,m.latest_pve_payload_id,m.latest_pvp_payload_id) WHERE p.source_snapshot_id IS NOT NULL
UNION SELECT s.id FROM public.character_master m CROSS JOIN LATERAL (SELECT id FROM public.lookup_snapshots s WHERE s.server_id=m.server_id AND s.character_name=m.character_name ORDER BY created_at DESC FETCH FIRST 10 ROWS WITH TIES) s
UNION SELECT s.id FROM public.character_master m CROSS JOIN LATERAL (SELECT id FROM public.lookup_snapshots s WHERE s.server_id=m.server_id AND s.character_name=m.character_name AND s.status='OK' AND s.raw_payload->'officialRaw' IS NOT NULL ORDER BY created_at DESC FETCH FIRST 10 ROWS WITH TIES) s
),
missing_links AS MATERIALIZED (select distinct session_id from public.extension_character_payloads where source_snapshot_id is null), synced AS MATERIALIZED (
 select source_snapshot_id from public.extension_character_payloads where source_snapshot_id is not null
 group by source_snapshot_id having bool_and(coalesce(master_sync_status='synced',false))
)
select s.id from public.lookup_snapshots s
join public.updater_sessions u on u.session_id=s.session_id and u.status IN ('completed','failed','cancelled','expired','error')
join synced p on p.source_snapshot_id=s.id
where s.id>coalesce(p_after_id,0) and s.status='OK'
 and s.created_at<statement_timestamp()-interval '24 hours'
 and (s.retained_parser_stats_v504 is null or (s.retained_parser_stats_v504->>'characterName'=s.character_name and (CASE WHEN jsonb_typeof(s.retained_parser_stats_v504->'stats')='object' THEN
       ((s.retained_parser_stats_v504->'stats') ?| array['equipmentNames','abyssEquipmentNames'])
       OR CASE WHEN jsonb_typeof(s.retained_parser_stats_v504#>'{stats,gearEvidence}')='object' THEN
         ((s.retained_parser_stats_v504#>'{stats,gearEvidence}') - array[
           'gearReasonCode','visibleEquipmentSlotCount','populatedEquipmentSlotCount',
           'namedEquipmentSlotCount','abyssEquipmentSlotCount','gearType','detectedGearType',
           'gearParseStatus']) <> '{}'::jsonb
       ELSE false END
     ELSE false END)))

 and not exists(select 1 from public.extension_character_payloads p where p.source_snapshot_id=s.id and p.character_name is distinct from s.character_name)
 and not exists(select 1 from missing_links p where p.session_id=s.session_id)
 and not exists(select 1 from protected k where k.id=s.id)
 and not exists(select 1 from public.lookup_session_targets t where t.snapshot_id=s.id and t.target_status is distinct from 'lookup_done')
order by s.id limit greatest(1,least(coalesce(p_limit,2000),5000));
$function$;
commit;
