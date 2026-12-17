create table private.sanctuary_daily_returns (
 team_id bigint references private.sanctuary_management_teams_v412 on delete cascade,
 force_no integer, party_no integer, seat integer, member_key text not null,
 original jsonb not null, duties jsonb not null, due timestamptz not null,
 primary key(team_id,force_no,party_no,seat), unique(team_id,member_key)
);
alter table private.sanctuary_daily_returns enable row level security;
revoke all on private.sanctuary_daily_returns from public,anon,authenticated;

create function private.sm_reserve_returns(tid bigint,items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare n int; boundary timestamptz;
begin
 boundary:=((date_trunc('day',now() at time zone 'Asia/Seoul')+interval '5 hours') at time zone 'Asia/Seoul');
 if boundary<=now() then boundary:=boundary+interval '24 hours'; end if;
 insert into private.sanctuary_daily_returns
 select tid,f.force_no,a.party_no,s.slot_no,p.member_key,to_jsonb(s),
 coalesce((select jsonb_agg(to_jsonb(r)) from private.sanctuary_boss_roles_v536 r where r.team_id=tid and r.force_no=f.force_no and r.character_id=s.character_id),'[]'),boundary
 from private.sanctuary_management_slots_v412 s
 join private.sanctuary_management_teams_v412 t using(team_id)
 join private.sanctuary_management_forces_v412 f using(team_id,force_id)
 join private.sanctuary_management_parties_v412 a using(team_id,force_id,party_id)
 join private.kinojo_muspel_pin p on p.team_id=tid and p.member_key=private.kinojo_muspel_slot_key(s) and p.pinned
 join jsonb_to_recordset(items) i(id bigint,rev bigint) on i.id=s.slot_id and i.rev=s.revision
 where s.team_id=tid and (tid=13 or t.team_mode='FIXED') and t.status in ('ACTIVE','FULL');
 get diagnostics n=row_count;
 if n=0 or n<>jsonb_array_length(items) then raise exception '고정 상태나 명단이 변경됐어요. 새로고침해 주세요.'; end if;
end;$$;
revoke all on function private.sm_reserve_returns(bigint,jsonb) from public,anon,authenticated;

create view private.sm_return_seats with (security_invoker=true) as
 select r.*,s.slot_id,s.force_id,private.kinojo_muspel_slot_key(s) occupant
 from private.sanctuary_daily_returns r
 join private.sanctuary_management_forces_v412 f using(team_id,force_no)
 join private.sanctuary_management_parties_v412 p using(team_id,force_id,party_no)
 join private.sanctuary_management_slots_v412 s on s.team_id=r.team_id and s.force_id=f.force_id and s.party_id=p.party_id and s.slot_no=r.seat;
revoke all on private.sm_return_seats from public,anon,authenticated;

create function private.sm_check_returns(tid bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from private.sanctuary_daily_returns where team_id=tid) then return;end if;
 if exists(select from private.sanctuary_daily_returns r left join private.sm_return_seats v using(team_id,member_key)
 left join private.kinojo_muspel_pin p on p.team_id=tid and p.member_key=v.occupant
 where r.team_id=tid and (v.slot_id is null or p.pinned or exists(
 select from private.sanctuary_management_slots_v412 s where s.team_id=tid and
 (private.kinojo_muspel_slot_key(s)=r.member_key or (s.force_id=v.force_id and s.slot_id<>v.slot_id and
 (s.owner_member_id=(r.original->>'owner_member_id')::bigint or s.owner_root_character_id=(r.original->>'owner_root_character_id')::bigint)))))) then
 raise exception '오전 5시 복귀 자리와 겹쳐요. 기존 고정 인원과 복귀 자리를 확인해 주세요.';
 end if;
end;$$;
revoke all on function private.sm_check_returns(bigint) from public,anon,authenticated;

-- Preserve the existing authenticated save, lease, permissions and idempotency checks.
do $patch$
declare src text; marker text:='v_result:=private.kinojo_sm_command_layout_v554(p_credential,p_request_key,v_action,p_payload,p_expected_revision);';
begin
 src:=pg_get_functiondef('public.kinojo_sanctuary_management_command_v2(text,text,text,jsonb,bigint)'::regprocedure);
 if strpos(src,marker)=0 then raise exception 'command signature changed'; end if;
 execute replace(src,marker,$add$
 if v_action='SAVE_COMPOSITION' and p_payload ? 'todayOnly' and not exists(
 select from private.sanctuary_management_commands_v412 where actor_member_id=v_member and request_key=btrim(p_request_key)) then
   perform private.kinojo_sm_assert_capability(v_caps,'roster');
   perform private.sm_reserve_returns(v_team_id,p_payload->'todayOnly');
 end if;
 $add$||marker||$add$
 if v_action='SAVE_COMPOSITION' and v_team_id is not null and not coalesce((v_result->>'replayed')::boolean,false) then
   if p_payload ? 'todayOnly' and (v_result->>'ok') is distinct from 'true' then raise exception '편성 저장에 실패했어요.';end if;
   perform private.sm_check_returns(v_team_id);
 end if;
 $add$);
end;$patch$;

create function private.sm_restore_returns(cutoff timestamptz) returns integer language plpgsql security definer set search_path='' as $$
declare v record; c private.sanctuary_management_slots_v412%rowtype; n integer:=0;
begin
 for v in select x.* from private.sm_return_seats x join private.sanctuary_management_teams_v412 t using(team_id)
  where x.due<=cutoff and t.status in ('ACTIVE','FULL') order by x.team_id,x.slot_id for update of t loop
  begin
   c:=jsonb_populate_record(null::private.sanctuary_management_slots_v412,v.original);
   if v.occupant is not null then continue;end if;
   update private.sanctuary_management_slots_v412 s set character_id=c.character_id,owner_member_id=c.owner_member_id,
    owner_root_character_id=c.owner_root_character_id,character_relation=c.character_relation,added_by_member_id=c.added_by_member_id,
    assignment_kind=c.assignment_kind,placement_locked=c.placement_locked,guest_snapshot=c.guest_snapshot,
    team_family_key=c.team_family_key,team_family_role=c.team_family_role,updated_at=now()
   where s.slot_id=v.slot_id and private.kinojo_muspel_slot_key(s) is null;
   if not found then continue;end if;
   insert into private.kinojo_muspel_pin(team_id,member_key,pinned) values(v.team_id,v.member_key,true)
   on conflict(team_id,member_key) do update set pinned=true,changed_at=now();
   insert into private.sanctuary_boss_roles_v536 select * from jsonb_populate_recordset(null::private.sanctuary_boss_roles_v536,v.duties) on conflict do nothing;
   update private.sanctuary_management_forces_v412 set updated_at=now(),status=case when not exists(select from private.sanctuary_management_slots_v412 s where s.force_id=v.force_id and private.kinojo_muspel_slot_key(s) is null) then 'FULL' else 'OPEN' end where force_id=v.force_id;
   update private.sanctuary_management_teams_v412 set updated_at=now(),status=case when not exists(select from private.sanctuary_management_slots_v412 s where s.team_id=v.team_id and private.kinojo_muspel_slot_key(s) is null) then 'FULL' else 'ACTIVE' end where team_id=v.team_id;
   delete from private.sanctuary_daily_returns where team_id=v.team_id and member_key=v.member_key;
   n:=n+1;
  exception when integrity_constraint_violation then raise warning 'Return pending for team %, slot %',v.team_id,v.slot_id;
  end;
 end loop;
 return n;
end;$$;
revoke all on function private.sm_restore_returns(timestamptz) from public,anon,authenticated;
create or replace function public.kinojo_fixed_pins_v2(p_credential text,p_team bigint,p_slot bigint default null,p_rev bigint default null,p_keep boolean default null)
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
  if p_keep and exists(select from private.sm_return_seats where team_id=p_team and slot_id=p_slot) then raise exception '오전 5시 복귀 예정 자리에는 대타를 고정할 수 없어요.';end if;
  select private.kinojo_muspel_slot_key(s) into family from private.sanctuary_management_slots_v412 s where s.team_id=p_team and s.slot_id=p_slot and s.revision=p_rev for update;
  if family is null then raise exception '편성이 바뀌었어요. 새로고침해 주세요.';end if;
  insert into private.kinojo_muspel_pin(team_id,member_key,pinned,changed_by) values(p_team,family,p_keep,mid)
  on conflict(team_id,member_key) do update set pinned=excluded.pinned,changed_by=mid,changed_at=now();
 end if;
 return jsonb_build_object('returning',coalesce((select jsonb_object_agg(slot_id,due) from private.sm_return_seats where team_id=p_team),'{}'),'edit',caps->'canEditRoster','slots',coalesce((select jsonb_object_agg(s.slot_id,jsonb_build_object('rev',s.revision,'keep',coalesce(p.pinned,false))) from private.sanctuary_management_slots_v412 s left join private.kinojo_muspel_pin p on p.team_id=s.team_id and p.member_key=private.kinojo_muspel_slot_key(s) where s.team_id=p_team and private.kinojo_muspel_slot_key(s) is not null),'{}'::jsonb));
end;$$;
revoke all on function public.kinojo_fixed_pins_v2(text,bigint,bigint,bigint,boolean) from public;
grant execute on function public.kinojo_fixed_pins_v2(text,bigint,bigint,bigint,boolean) to anon,authenticated;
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
 perform private.sm_restore_returns(cutoff);
 return total;
end;$$;
