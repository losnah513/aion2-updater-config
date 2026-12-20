-- Only complete, same-job gear and boards can seed the simulator.
create table private.arcana_skill_projection (
 master_id bigint primary key references public.character_master(id) on delete cascade,
 job_id uuid not null references public.character_detail_refresh_jobs(id) on delete cascade,
 observed timestamptz not null, body jsonb not null
);
alter table private.arcana_skill_projection enable row level security;
revoke all on private.arcana_skill_projection from public, anon, authenticated;
create function private.arcana_project(j public.character_detail_refresh_jobs)
returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare items jsonb; boards jsonb; skills jsonb;
begin
 if j.status is distinct from 'completed' or j.completed_at is null then return; end if;
 select jsonb_agg(jsonb_build_object('slotPosName',t->>'slotPosName','skillData',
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
end $$;
revoke all on function private.arcana_project(public.character_detail_refresh_jobs) from public,anon,authenticated;
create function private.arcana_on_complete() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform private.arcana_project(new);
 return new;
exception when others then raise warning 'arcana projection skipped %',sqlstate; return new;
end $$;
revoke all on function private.arcana_on_complete() from public,anon,authenticated;
create trigger arcana_project_completed after insert or update of status on public.character_detail_refresh_jobs
 for each row when (new.status='completed') execute function private.arcana_on_complete();
do $$ declare j public.character_detail_refresh_jobs; begin
 for j in select distinct on(character_master_id) * from public.character_detail_refresh_jobs
 where status='completed' order by character_master_id,completed_at desc loop perform private.arcana_project(j); end loop;
end $$;
create function public.arcana_skill_read_v1(p_master bigint) returns jsonb language sql stable security definer
set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('job',case when a.observed>now()-interval '24 hours' then a.body end,
 'guest',public.arcana_power_read(m.id),
 'at',s.snapshot_refreshed_at,'levels',(select jsonb_agg(jsonb_build_object('name',x->>'name','level',x->'level','category',x->>'category'))
 from jsonb_array_elements(s.snapshot_skills) x where x->>'category' in ('active','passive')))
 from public.character_master m left join private.arcana_skill_projection a on a.master_id=m.id
 left join public.character_skill_current_state s on s.character_master_id=m.id and s.validation_status='VALID'
 and exists(select from public.character_skill_current_state_control where enabled)
 where m.id=p_master and m.is_active and not m.visibility_excluded and not m.lookup_excluded
$$;
revoke all on function public.arcana_skill_read_v1(bigint) from public,anon,authenticated;
grant execute on function public.arcana_skill_read_v1(bigint) to service_role;
