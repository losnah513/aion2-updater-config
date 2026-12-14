-- Read-only. Before and after rollout, compare the four entryModes arrays and force counts.
select code,metadata->'entryModes' as modes from public.sanctuary_master order by code;
select difficulty,count(*) as forces from private.sanctuary_management_forces_v412 group by difficulty;
-- After migration: 12/10/1/10/9 rows, six level-only exploration entries.
select category,count(*) as entries,count(*) filter(where min_combat_power is null) as level_only
from private.content_entry_requirements group by category order by min(position);
-- Must return zero rows. HARD is the storage key for Rudra challenge.
select c.name,c.mode_label,c.min_level,c.min_combat_power
from private.content_entry_requirements c left join public.sanctuary_master m on m.code=c.sanctuary_code
where c.category='성역' and (
  private.kinojo_sm_min_item_level_v452(m.id,upper(c.mode_key)) is distinct from c.min_combat_power
  or not exists(select 1 from jsonb_array_elements(m.metadata->'entryModes') j
                where j->>'key'=c.mode_key and (j->>'minLevel')::int=c.min_level
                  and (j->>'minCombatPower')::int=c.min_combat_power and not j ? 'minItemLevel')
);
-- Authenticated and public payloads use the same thresholds. No roster writes or session required.
select jsonb_array_length(public.kinojo_sanctuary_management_public_bootstrap_v456('kaldrix')->'entryCatalog') as expected_42;
