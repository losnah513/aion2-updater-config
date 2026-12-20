CREATE OR REPLACE FUNCTION private.arcana_project(j character_detail_refresh_jobs)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare items jsonb; boards jsonb; skills jsonb;
begin
 if j.status is distinct from 'completed' or j.completed_at is null then return; end if;
 select jsonb_agg((case when t->>'slotPosName' in ('Ring1','Ring2') then
   jsonb_build_object('id',t->'id','grade',t->'grade','icon',t->'icon') else '{}'::jsonb end) ||
   jsonb_build_object('slotPosName',t->>'slotPosName','skillData',
   case when j.arcana_only then t->'skillData' when g.refresh_job_id is not null then
   jsonb_build_object('category',g.category,'slot_pos_name',g.slot_pos_name,'item_name',g.item_name,
    'options',g.raw_payload->'subSkills','stats',g.raw_payload->'subStats') end) order by ord)
 into items from jsonb_array_elements(j.equipment_targets) with ordinality e(t,ord)
 left join public.character_equipment_detail_latest g on not j.arcana_only and g.character_master_id=j.character_master_id
 and g.refresh_job_id=j.id and g.slot_pos_name=t->>'slotPosName'
 where t->>'slotPosName' in ('MainHand','SubHand','Helmet','Shoulder','Torso','Pants','Gloves','Boots','Cape',
 'Necklace','Earring1','Earring2','Ring1','Ring2','Arcana1','Arcana2','Arcana3','Arcana4','Arcana5','Arcana6');
 if j.arcana_only then boards:=j.base_info_payload->'skillBoards';
 else select jsonb_agg(jsonb_build_object('name',board_name,'effects',raw_payload->'openSkillEffectList') order by board_name)
 into boards from public.character_daevanion_detail_latest where refresh_job_id=j.id and character_master_id=j.character_master_id
 and board_name in ('네자칸','지켈','바이젤','트리니엘'); end if;
 select jsonb_agg(s-'icon' order by ord) into skills
 from jsonb_array_elements(j.base_equipment_payload#>'{skill,skillList}') with ordinality e(s,ord);
 if jsonb_array_length(items) is distinct from 20 or jsonb_array_length(boards) is distinct from 4
 or skills is null or exists(select from jsonb_array_elements(items) x where x#>>'{skillData,slot_pos_name}' is distinct from x->>'slotPosName')
 or exists(select from jsonb_array_elements(boards) b where jsonb_typeof(b->'effects') is distinct from 'array') then return; end if;
 insert into private.arcana_skill_projection as a values(j.character_master_id,j.id,j.completed_at,
 jsonb_build_object('id',j.id,'character_id',j.character_id,'completed_at',j.completed_at,'origin',j.summary->'origin',
 'profile',(j.base_info_payload->'profile')-array['titleName','titleGrade','regionName'],
 'skills',skills,'items',items,'boards',boards))
 on conflict(master_id) do update set job_id=excluded.job_id, observed=excluded.observed,body=excluded.body
 where a.observed<=excluded.observed;
end $function$
;
