create table private.kinojo_muspel_pin (
 team_id bigint not null references private.sanctuary_management_teams_v412(team_id) on delete cascade,
 member_key text not null, pinned boolean not null, changed_at timestamptz not null default now(), changed_by bigint,
 primary key(team_id,member_key)
);
alter table private.kinojo_muspel_pin enable row level security;
revoke all on private.kinojo_muspel_pin from public,anon,authenticated;
create function private.kinojo_muspel_slot_key(s private.sanctuary_management_slots_v412) returns text language sql immutable set search_path='' as $$
 select case when s.character_id is not null then 'c'||s.character_id::text when s.assignment_kind='TEAM_GUEST' then 'g'||(s.guest_snapshot->>'guestId') when s.assignment_kind='RANDOM_ALT' then 'r'||s.owner_root_character_id::text||':'||s.force_id::text end
$$;
revoke all on function private.kinojo_muspel_slot_key(private.sanctuary_management_slots_v412) from public,anon,authenticated;
create function public.kinojo_muspel_pins_v1(p_credential text,p_slot bigint default null,p_rev bigint default null,p_keep boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor jsonb:=private.kinojo_sm_actor_v412(p_credential);
 mid bigint:=(actor->>'memberId')::bigint;
 family text; caps jsonb;
begin
 if mid is null or not exists(select from private.sanctuary_management_settings_v412 where singleton and read_enabled) then raise exception '성역을 조회할 수 없습니다.';end if;
 if not exists(select from private.sanctuary_management_teams_v412 t join public.sanctuary_master m on t.sanctuary_id=m.id where t.team_id=13 and m.code='kaldrix' and t.title='쿠르 팀' and t.archived_at is null and t.status in ('ACTIVE','FULL')) then return '{}'::jsonb;end if;
 caps:=private.kinojo_sm_capabilities(mid,13);
 if p_keep is not null then
  perform private.kinojo_sm_assert_pilot_write_v439(p_credential,'SAVE_COMPOSITION');
  perform private.kinojo_sm_assert_capability(caps,'roster');
  perform 1 from private.sanctuary_management_teams_v412 where team_id=13 for update;
  select private.kinojo_muspel_slot_key(s) into family from private.sanctuary_management_slots_v412 s where s.team_id=13 and s.slot_id=p_slot and s.revision=p_rev for update;
  if family is null then raise exception '편성이 바뀌었어요. 새로고침해 주세요.';end if;
  insert into private.kinojo_muspel_pin(team_id,member_key,pinned,changed_by) values(13,family,p_keep,mid)
  on conflict(team_id,member_key) do update set pinned=excluded.pinned,changed_by=mid,changed_at=now();
 end if;
 return jsonb_build_object('edit',caps->'canEditRoster','slots',coalesce((select jsonb_object_agg(s.slot_id,jsonb_build_object('rev',s.revision,'keep',coalesce(p.pinned,false))) from private.sanctuary_management_slots_v412 s left join private.kinojo_muspel_pin p on p.team_id=s.team_id and p.member_key=private.kinojo_muspel_slot_key(s) where s.team_id=13 and private.kinojo_muspel_slot_key(s) is not null),'{}'::jsonb));
end;$$;
revoke all on function public.kinojo_muspel_pins_v1(text,bigint,bigint,boolean) from public;
grant execute on function public.kinojo_muspel_pins_v1(text,bigint,bigint,boolean) to anon,authenticated;
create function private.kinojo_muspel_daily_clear() returns integer language plpgsql security definer set search_path='' as $$
declare
 cutoff timestamptz:=(((now() at time zone 'Asia/Seoul')::date + time '05:00') at time zone 'Asia/Seoul');
 removed bigint[]; count_removed int;
begin
 if now()<cutoff then return 0;end if;
 perform 1 from private.sanctuary_management_teams_v412 t join public.sanctuary_master m on m.id=t.sanctuary_id where t.team_id=13 and m.code='kaldrix' and t.title='쿠르 팀' and t.status in ('ACTIVE','FULL') and t.archived_at is null for update of t;
 if not found then return 0;end if;
 select array_agg(s.slot_id) into removed from private.sanctuary_management_slots_v412 s left join private.kinojo_muspel_pin p on p.team_id=s.team_id and p.member_key=private.kinojo_muspel_slot_key(s) where s.team_id=13 and private.kinojo_muspel_slot_key(s) is not null and not coalesce(p.pinned,false) and s.updated_at<cutoff and coalesce(p.changed_at,'-infinity'::timestamptz)<cutoff;
 if removed is null then return 0;end if;
 delete from private.sanctuary_boss_roles_v536 r using private.sanctuary_management_slots_v412 s,private.sanctuary_management_forces_v412 f where s.slot_id=any(removed) and s.team_id=13 and f.force_id=s.force_id and r.team_id=s.team_id and r.force_no=f.force_no and r.character_id=s.character_id;
 update private.sanctuary_management_slots_v412 set character_id=null,owner_member_id=null,owner_root_character_id=null,character_relation=null,added_by_member_id=null,assignment_kind='ACTUAL_CHARACTER',placement_locked=false,guest_snapshot=null,team_family_key=null,team_family_role=null where team_id=13 and slot_id=any(removed);
 get diagnostics count_removed=row_count;
 update private.sanctuary_management_forces_v412 set status=case when status='FULL' then 'OPEN' else status end,updated_at=now() where team_id=13 and force_id in (select force_id from private.sanctuary_management_slots_v412 where slot_id=any(removed));
 update private.sanctuary_management_teams_v412 set status='ACTIVE' where team_id=13;
 return count_removed;
end;$$;
revoke all on function private.kinojo_muspel_daily_clear() from public,anon,authenticated;
-- Keep the original team identity, schedule, rights, and family links.
create table private.kinojo_muspel_merge_261217 (id bigint primary key, saved_at timestamptz default now(), previous_slots jsonb, previous_roles jsonb, source_team jsonb);
alter table private.kinojo_muspel_merge_261217 enable row level security;
revoke all on private.kinojo_muspel_merge_261217 from public,anon,authenticated;
do $transfer$
declare
 source_row private.sanctuary_temporary_teams%rowtype;
 moved integer;
begin
 perform 1 from private.sanctuary_management_teams_v412 t join public.sanctuary_master m on m.id=t.sanctuary_id where t.team_id=13 and t.title='쿠르 팀' and m.code='kaldrix' and t.revision=276 and t.status='ACTIVE' for update of t;
 if not found or exists(select 1 from private.sanctuary_management_edit_leases_v412 where team_id=13 and expires_at>now()) then raise exception '쿠르 팀 변경 또는 편집 중';end if;
 select * into strict source_row from private.sanctuary_temporary_teams where scope='kaldrix' and week_start=date '2026-12-16' and rev=1 and body->'forces'='[["0-0","6-0","5-0",null,null,"4-0","3-0","1-0","2-0",null],["1-1","6-1","3-1","2-1",null,"4-1","0-1","5-1",null,null]]'::jsonb for update;
 perform 1 from private.sanctuary_management_slots_v412 where team_id=13 for update;
 if (select count(*) from private.sanctuary_management_slots_v412 where team_id=13 and (character_id is not null or assignment_kind<>'ACTUAL_CHARACTER'))<>14 then raise exception '쿠르 팀 명단 변경';end if;
 insert into private.kinojo_muspel_merge_261217(id,previous_slots,previous_roles,source_team) values(
 13,(select jsonb_agg(to_jsonb(s)) from private.sanctuary_management_slots_v412 s where team_id=13),
 (select jsonb_agg(to_jsonb(r)) from private.sanctuary_boss_roles_v536 r where team_id=13),to_jsonb(source_row));
 create temp table muspel_map_261217 on commit drop as
 select dst.slot_id target_slot,f.force_no,src.character_id,src.owner_member_id,src.owner_root_character_id,src.character_relation,src.added_by_member_id,src.placement_locked,src.team_family_key,src.team_family_role
 from private.sanctuary_management_slots_v412 dst join private.sanctuary_management_parties_v412 p using(team_id,force_id,party_id) join private.sanctuary_management_forces_v412 f using(team_id,force_id)
 cross join lateral (select source_row.body->'members'->(source_row.body->'forces'->(f.force_no::int-1)->>((p.party_no::int-1)*5+dst.slot_no::int-1)) person) x
 join public.character_master m on m.character_name=x.person->>'name' and m.server_name=x.person->>'server'
 join private.sanctuary_management_slots_v412 src on src.team_id=dst.team_id and src.character_id=m.id where dst.team_id=13;
 if (select count(distinct character_id) from muspel_map_261217)<>14 or (select count(distinct target_slot) from muspel_map_261217)<>14 then raise exception '명단 대조 실패';end if;
 -- Keep each mechanic in its original force, with the same player's participating character.
 update private.sanctuary_boss_roles_v536 r set character_id=m.character_id from private.sanctuary_management_slots_v412 src join muspel_map_261217 m using(owner_root_character_id)
 where src.team_id=13 and r.team_id=13 and r.character_id=src.character_id and r.force_no=m.force_no and r.character_id<>m.character_id;
 update private.sanctuary_management_slots_v412 set character_id=null,owner_member_id=null,owner_root_character_id=null,character_relation=null,added_by_member_id=null,placement_locked=false,team_family_key=null,team_family_role=null where team_id=13 and character_id is not null;
 update private.sanctuary_management_slots_v412 dst set character_id=m.character_id,owner_member_id=m.owner_member_id,owner_root_character_id=m.owner_root_character_id,character_relation=m.character_relation,added_by_member_id=m.added_by_member_id,placement_locked=m.placement_locked,team_family_key=m.team_family_key,team_family_role=m.team_family_role
 from muspel_map_261217 m where dst.team_id=13 and dst.slot_id=m.target_slot;
 get diagnostics moved=row_count;
 if moved<>14 then raise exception '편성 오류';end if;
 insert into private.kinojo_muspel_pin(team_id,member_key,pinned) select team_id,private.kinojo_muspel_slot_key(s),true from private.sanctuary_management_slots_v412 s where s.team_id=13 and s.character_id is not null;
 update private.sanctuary_management_forces_v412 set updated_at=now() where team_id=13;
 update private.sanctuary_management_teams_v412 set updated_at=now() where team_id=13;
 delete from private.sanctuary_temporary_teams where id=source_row.id and rev=source_row.rev;
end;$transfer$;
set constraints all immediate;
create function private.kinojo_muspel_forget_pin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.kinojo_muspel_pin p where p.team_id=13 and p.member_key=private.kinojo_muspel_slot_key(old) and not exists(select 1 from private.sanctuary_management_slots_v412 s where s.team_id=13 and private.kinojo_muspel_slot_key(s)=p.member_key);
 return null;
end;$$;
revoke all on function private.kinojo_muspel_forget_pin() from public,anon,authenticated;
create constraint trigger kinojo_muspel_pin_departure after update or delete on private.sanctuary_management_slots_v412 deferrable initially deferred for each row when(old.team_id=13) execute function private.kinojo_muspel_forget_pin();
select cron.schedule('kinojo-kaldrix-13-unpinned-0500-kst','0 20 * * *','select private.kinojo_muspel_daily_clear();');
