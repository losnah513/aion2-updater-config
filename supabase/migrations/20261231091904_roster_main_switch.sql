-- One pending successor per family. Never store a session credential.
create table private.roster_main_plans (
 id uuid primary key default gen_random_uuid(),
 root_id bigint not null, target_id bigint not null check(target_id<>root_id),
 actor_id bigint not null, revision text not null,
 created_at timestamptz not null default now(), finished_at timestamptz,
 outcome text, check ((finished_at is null) = (outcome is null))
);
create unique index roster_main_pending on private.roster_main_plans(root_id) where finished_at is null;
revoke all on private.roster_main_plans from public,anon,authenticated;
alter table private.roster_main_plans enable row level security;

create function public.kinojo_roster_main_plan(p_session_token text,p_mode text,p_root bigint,
 p_target bigint default null,p_revision text default null,p_plan uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog set lock_timeout='750ms' as $$
declare auth jsonb; fam jsonb; plan jsonb; powers jsonb; root bigint;
begin
 auth:=public.kinojo_web_session_validate_v320(p_session_token,false);
 if auth->>'ok' is distinct from 'true' or auth#>>'{profile,canManage}' is distinct from 'true' then
  return jsonb_build_object('ok',false,'code','FAMILY_FORBIDDEN'); end if;
 if p_mode in ('reserve','cancel') then
  lock table public.character_master in share row exclusive mode;
 end if;
 fam:=private.kinojo_roster_family_state_v477(p_root);
 root:=(fam->>'rootId')::bigint;
 if root is null or (p_mode<>'load' and (root<>p_root or fam->>'revision' is distinct from p_revision)) then
  return jsonb_build_object('ok',false,'message','관계가 바뀌었습니다. 닫고 다시 불러오세요.'); end if;
 if p_mode='reserve' then
  if not exists(select from public.character_master c join public.character_master m on m.id=root
   where m.is_main and c.id=p_target and c.id<>root and not c.is_main and c.main_character_id=root
   and (fam->'items') @> jsonb_build_array(jsonb_build_object('characterId',c.id::text))) then
   return jsonb_build_object('ok',false,'message','현재 연결된 부캐를 선택하세요.'); end if;
  insert into private.roster_main_plans(root_id,target_id,actor_id,revision)
   values(root,p_target,(auth#>>'{profile,id}')::bigint,p_revision) on conflict do nothing;
  if not found then return jsonb_build_object('ok',false,'message','이미 예약되어 있습니다. 다시 불러오세요.'); end if;
 elsif p_mode='cancel' then
  update private.roster_main_plans set outcome='cancelled',finished_at=now()
   where root_id=root and id=p_plan and finished_at is null;
  if not found then return jsonb_build_object('ok',false,'message','예약이 변경되었습니다. 다시 불러오세요.'); end if;
 elsif p_mode is distinct from 'load' then return jsonb_build_object('ok',false); end if;
 select jsonb_build_object('id',id,'target',target_id::text) into plan
  from private.roster_main_plans where root_id=root and finished_at is null;
 select jsonb_object_agg(c.id::text,c.latest_pve_combat_power) into powers
  from public.character_master c join jsonb_array_elements(fam->'items') e on c.id=(e->>'characterId')::bigint;
 return jsonb_build_object('ok',true,'family',fam,'plan',plan,'powers',powers);
exception when lock_not_available then return jsonb_build_object('ok',false,'message','잠시 후 다시 시도하세요.');
end $$;
revoke all on function public.kinojo_roster_main_plan(text,text,bigint,bigint,text,uuid) from public,anon,authenticated;
grant execute on function public.kinojo_roster_main_plan(text,text,bigint,bigint,text,uuid) to service_role;

-- Invalidate pending plans during a manual switch, unlink or deactivation.
create function private.roster_main_invalidate() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 update private.roster_main_plans set outcome='relation_changed',finished_at=now()
 where finished_at is null and (root_id=old.id or target_id=old.id);
 return null;
end $$;
revoke all on function private.roster_main_invalidate() from public,anon,authenticated;
create trigger roster_main_invalidate after update on public.character_master for each row
 when (old.is_main is distinct from new.is_main or old.main_character_id is distinct from new.main_character_id
 or new.is_active is false or new.status='DELETED' or new.visibility_excluded is true)
 execute function private.roster_main_invalidate();

create function private.run_roster_main_plans() returns void
language plpgsql set search_path=pg_catalog set lock_timeout='750ms' as $$
declare p private.roster_main_plans%rowtype; fam jsonb; result jsonb; reason text; alts bigint[];
begin
 if not exists(select from private.roster_main_plans where finished_at is null) then return; end if;
 lock table public.character_master in share row exclusive mode;
 if exists(select from public.kinojo_server_automation_settings where automation_key='character_refresh' and running) then return; end if;
 for p in select * from private.roster_main_plans where finished_at is null order by created_at for update loop
  fam:=private.kinojo_roster_family_state_v477(p.root_id);
  if fam->>'revision' is distinct from p.revision or fam->>'rootId' is distinct from p.root_id::text then
   reason:='relation_changed';
  elsif not exists(select from public.member_codes where id=p.actor_id and is_active and level>=1 and (can_manage or level>=3) for update) then
   reason:='permission_lost';
  elsif not exists(select from public.character_master m join public.character_master a on a.main_character_id=m.id
    where m.id=p.root_id and m.is_main and a.id=p.target_id and not a.is_main
    and m.latest_pve_combat_power>0 and a.latest_pve_combat_power>m.latest_pve_combat_power
    and least(m.last_synced_at,a.last_synced_at)>now()-interval '26 hours'
    and m.last_synced_at is not null and a.last_synced_at is not null) then continue;
  else
   alts:=array(select (e->>'characterId')::bigint from jsonb_array_elements(fam->'items') e where e->>'characterId'<>p.target_id::text);
   result:=private.kinojo_roster_family_save_v487(p.actor_id,'auto_'||p.id::text,p.target_id,alts,
    jsonb_build_array(jsonb_build_object('rootId',p.root_id::text,'revision',p.revision)),'{}'::bigint[]);
   reason:=case when result->>'ok'='true' then 'completed' else coalesce(result->>'code','blocked') end;
  end if;
  update private.roster_main_plans set outcome=reason,finished_at=now() where id=p.id;
 end loop;
end $$;
revoke all on function private.run_roster_main_plans() from public,anon,authenticated;
-- UTC 19:35, 01:15, 13:15 = KST 04:35, 10:15, 22:15
select cron.schedule('roster-main-after-alt','35 19 * * *','select private.run_roster_main_plans()');
select cron.schedule('roster-main-after-main','15 1,13 * * *','select private.run_roster_main_plans()');
