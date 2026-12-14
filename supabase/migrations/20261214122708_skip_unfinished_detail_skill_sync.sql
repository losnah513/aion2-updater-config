CREATE OR REPLACE FUNCTION public.kinojo_character_skill_manual_sync_v415()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
 SET statement_timeout TO '2s'
 SET lock_timeout TO '500ms'
AS $function$
begin
  -- Only completed snapshots can contribute manual skills. Never lock the
  -- skill row while claiming or handing off an unfinished detail batch.
  if tg_op = 'INSERT' then
    if new.status not in ('completed','partial_failed') then return new; end if;
  elsif tg_op = 'UPDATE' then
    if old.status not in ('completed','partial_failed')
       and new.status not in ('completed','partial_failed') then return new; end if;
  end if;
  -- Progress/heartbeat-only updates do not alter the selected skill source.
  if tg_op = 'UPDATE' then
    if old.character_master_id is not distinct from new.character_master_id
       and old.status is not distinct from new.status
       and old.completed_at is not distinct from new.completed_at
       and (old.base_equipment_payload #> '{skill,skillList}')
         is not distinct from (new.base_equipment_payload #> '{skill,skillList}') then
      return new;
    end if;
  end if;
  if tg_op = 'DELETE' then
    perform public.kinojo_character_skill_manual_refresh_v415(old.character_master_id);
    return old;
  end if;

  if tg_op = 'UPDATE'
     and old.character_master_id is distinct from new.character_master_id then
    perform public.kinojo_character_skill_manual_refresh_v415(old.character_master_id);
  end if;

  perform public.kinojo_character_skill_manual_refresh_v415(new.character_master_id);
  return new;
end;
$function$
