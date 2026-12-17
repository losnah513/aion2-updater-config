create function public.kinojo_fixed_pins_v2(p_credential text,p_team bigint,p_slot bigint default null,p_rev bigint default null,p_keep boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor jsonb:=private.kinojo_sm_actor_v412(p_credential);
 mid bigint:=(actor->>'memberId')::bigint;
 family text; caps jsonb;
begin
 if mid is null or not exists(select from private.sanctuary_management_settings_v412 where singleton and read_enabled) then raise exception '성역을 조회할 수 없습니다.';end if;
 if not exists(select from private.sanctuary_management_teams_v412 t join public.sanctuary_master m on t.sanctuary_id=m.id where t.team_id=p_team and (t.team_mode='FIXED' or t.team_id=13) and t.archived_at is null and t.status in ('ACTIVE','FULL')) then return '{}'::jsonb;end if;
 caps:=private.kinojo_sm_capabilities(mid,p_team);
 if p_keep is not null then
  perform private.kinojo_sm_assert_pilot_write_v439(p_credential,'SAVE_COMPOSITION');
  perform private.kinojo_sm_assert_capability(caps,'roster');
  perform 1 from private.sanctuary_management_teams_v412 where team_id=p_team for update;
  select private.kinojo_muspel_slot_key(s) into family from private.sanctuary_management_slots_v412 s where s.team_id=p_team and s.slot_id=p_slot and s.revision=p_rev for update;
  if family is null then raise exception '편성이 바뀌었어요. 새로고침해 주세요.';end if;
  insert into private.kinojo_muspel_pin(team_id,member_key,pinned,changed_by) values(p_team,family,p_keep,mid)
  on conflict(team_id,member_key) do update set pinned=excluded.pinned,changed_by=mid,changed_at=now();
 end if;
 return jsonb_build_object('edit',caps->'canEditRoster','slots',coalesce((select jsonb_object_agg(s.slot_id,jsonb_build_object('rev',s.revision,'keep',coalesce(p.pinned,false))) from private.sanctuary_management_slots_v412 s left join private.kinojo_muspel_pin p on p.team_id=s.team_id and p.member_key=private.kinojo_muspel_slot_key(s) where s.team_id=p_team and private.kinojo_muspel_slot_key(s) is not null),'{}'::jsonb));
end;$$;
revoke all on function public.kinojo_fixed_pins_v2(text,bigint,bigint,bigint,boolean) from public;
grant execute on function public.kinojo_fixed_pins_v2(text,bigint,bigint,bigint,boolean) to anon,authenticated;
create or replace function private.kinojo_muspel_forget_pin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.kinojo_muspel_pin p where p.team_id=old.team_id and p.member_key=private.kinojo_muspel_slot_key(old) and not exists(select 1 from private.sanctuary_management_slots_v412 s where s.team_id=old.team_id and private.kinojo_muspel_slot_key(s)=p.member_key);
 return null;
end;$$;
revoke all on function private.kinojo_muspel_forget_pin() from public,anon,authenticated;
drop trigger kinojo_muspel_pin_departure on private.sanctuary_management_slots_v412;
create constraint trigger kinojo_muspel_pin_departure after update or delete on private.sanctuary_management_slots_v412 deferrable initially deferred for each row when(old.character_id is not null or old.assignment_kind<>'ACTUAL_CHARACTER') execute function private.kinojo_muspel_forget_pin();
insert into private.kinojo_muspel_pin(team_id,member_key,pinned)
select s.team_id,private.kinojo_muspel_slot_key(s),true
from private.sanctuary_management_slots_v412 s join private.sanctuary_management_teams_v412 t using(team_id)
where (t.team_mode='FIXED' or t.team_id=13) and t.archived_at is null and t.status in ('ACTIVE','FULL') and private.kinojo_muspel_slot_key(s) is not null
on conflict(team_id,member_key) do nothing;
create or replace function private.kinojo_muspel_daily_clear() returns integer language plpgsql security definer set search_path='' as $$
declare
 cutoff timestamptz:=(((now() at time zone 'Asia/Seoul')::date + time '05:00') at time zone 'Asia/Seoul');
 removed bigint[]; count_removed int; target bigint; total integer:=0;
begin
 if now()<cutoff then return 0;end if;
 for target in select t.team_id from private.sanctuary_management_teams_v412 t where (t.team_mode='FIXED' or t.team_id=13) and t.archived_at is null and t.status in ('ACTIVE','FULL') order by t.team_id for update loop
 select array_agg(s.slot_id) into removed from private.sanctuary_management_slots_v412 s left join private.kinojo_muspel_pin p on p.team_id=s.team_id and p.member_key=private.kinojo_muspel_slot_key(s) where s.team_id=target and private.kinojo_muspel_slot_key(s) is not null and not coalesce(p.pinned,false) and s.updated_at<cutoff and coalesce(p.changed_at,'-infinity'::timestamptz)<cutoff;
 if removed is null then continue;end if;
 delete from private.sanctuary_boss_roles_v536 r using private.sanctuary_management_slots_v412 s,private.sanctuary_management_forces_v412 f where s.slot_id=any(removed) and s.team_id=target and f.force_id=s.force_id and r.team_id=s.team_id and r.force_no=f.force_no and r.character_id=s.character_id;
 update private.sanctuary_management_slots_v412 set character_id=null,owner_member_id=null,owner_root_character_id=null,character_relation=null,added_by_member_id=null,assignment_kind='ACTUAL_CHARACTER',placement_locked=false,guest_snapshot=null,team_family_key=null,team_family_role=null where team_id=target and slot_id=any(removed);
 get diagnostics count_removed=row_count;
 update private.sanctuary_management_forces_v412 set status=case when status='FULL' then 'OPEN' else status end,updated_at=now() where team_id=target and force_id in (select force_id from private.sanctuary_management_slots_v412 where slot_id=any(removed));
 update private.sanctuary_management_teams_v412 set status='ACTIVE' where team_id=target;
 total:=total+count_removed;
 end loop;
 return total;
end;$$;
