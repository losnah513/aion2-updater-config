-- Only verified, stable IDs can propagate across a rename or transfer.
do $patch$
declare d text; anchor text;
begin
 d:=pg_get_functiondef('public.kinojo_identity_history_apply_v287()'::regprocedure);
 anchor:=$old$or public.kinojo_normalize_character_name(main_character_name)
          = public.kinojo_normalize_character_name(new.previous_character_name)$old$;
 if strpos(d,anchor)=0 then raise exception 'family propagation changed';end if;
 d:=replace(d,anchor,'');
 -- Do not allow an unrelated history entry to reassign a family.
 d:=replace(d,'if v_is_main then',$check$if v_is_main and exists(
   select from public.character_master m where m.id=new.character_id
   and nullif(m.char_key,'') is not null and m.char_key=new.char_key
   and (new.source in ('CHAR_KEY_RECOVERY','ADMIN_EXACT_CHAR_KEY','ADMIN_SERVER_IDENTITY_RECOVERY') or new.verified_at is not null)
 ) then$check$);
 d:=replace(d,'when coalesce(cm.exclusion_reason','when cm.is_active and cm.activity_inactive_at is null and coalesce(cm.exclusion_reason');
 d:=replace(d,'returning coalesce(is_main, false)', 'returning (coalesce(is_main,false) or main_character_id=id)');
 execute d;
end $patch$;

create or replace function private.kj_verified_owner_name() returns trigger
language plpgsql security definer set search_path='' as $$
declare owner_name text;
begin
 if new.main_character_id is null then return new; end if;
 -- Reject stale owner labels only with exact ID/key history. Never infer an owner from a name.
 select case when c.id=new.id then new.character_name else c.character_name end into owner_name
 from public.character_master c join public.character_identity_change_history h
 on h.character_id=c.id and h.char_key=c.char_key
 where c.id=new.main_character_id and nullif(c.char_key,'') is not null
 and (h.source='CHAR_KEY_RECOVERY' or h.verified_at is not null or h.source in ('ADMIN_EXACT_CHAR_KEY','ADMIN_SERVER_IDENTITY_RECOVERY'))
 and (h.previous_character_name=new.main_character_name
 or (c.id=new.id and h.current_character_name=new.character_name and h.previous_character_name=old.character_name
 and h.previous_server_id=old.server_id and h.current_server_id=new.server_id and new.char_key=h.char_key))
 limit 1;
 if owner_name is not null then
   new.main_character_name:=owner_name;
   new.is_main:=(new.id=new.main_character_id);
 end if;
 return new;
end $$;
revoke all on function private.kj_verified_owner_name() from public,anon,authenticated;
create trigger zz_kj_verified_owner_name before update of main_character_id,main_character_name,is_main,character_name,server_id on public.character_master
 for each row execute function private.kj_verified_owner_name();

-- Keep unresolved or inactive historical names out of list-based bootstrap.
create or replace function private.kj_hold_old_identity(sid int,n text) returns boolean
language sql stable set search_path='' as $$
 select exists(select from public.character_identity_change_history h join public.character_master m
 on m.id=h.character_id and m.char_key=h.char_key
 where h.previous_server_id=sid and nullif(h.char_key,'') is not null
 and (h.source in ('CHAR_KEY_RECOVERY','ADMIN_EXACT_CHAR_KEY','ADMIN_SERVER_IDENTITY_RECOVERY') or h.verified_at is not null)
 and public.kinojo_character_identity_key_v298(h.previous_character_name)=public.kinojo_character_identity_key_v298(n)
 and (m.server_id<>sid or m.character_name<>h.previous_character_name))
 and not exists(select from public.character_master e where e.server_id=sid and e.is_active and not e.visibility_excluded
 and nullif(e.char_key,'') is not null and public.kinojo_character_identity_key_v298(e.character_name)=public.kinojo_character_identity_key_v298(n))
$$;
revoke all on function private.kj_hold_old_identity(int,text) from public,anon,authenticated;
do $patch$
declare d text; anchor text:='if v_verified_alias_id is not null then';
begin
 d:=pg_get_functiondef('public.kinojo_prepare_lookup_queue_from_list_v296(text,text,jsonb,jsonb)'::regprocedure);
 if strpos(d,anchor)=0 then raise exception 'alias resolution changed';end if;
 execute replace(d,anchor,$replacement$if v_verified_alias_id is null and private.kj_hold_old_identity(v_server_id,v_name) then
      v_admin_excluded:=v_admin_excluded+1;
      continue;
    end if;
    if v_verified_alias_id is not null then$replacement$);
end $patch$;
-- Do not reapply the old owner label from in-flight queue rows after a verified transfer.
do $patch$
declare d text; anchor text:='character_name = v_name,
         corrected = true,';
begin
 d:=pg_get_functiondef('public.kinojo_character_identity_recovery_apply_v1(text,text,bigint,jsonb)'::regprocedure);
 if strpos(d,anchor)=0 then raise exception 'target update changed';end if;
 d:=replace(d,'v_main_renamed := coalesce(v_character.is_main, false) is true','v_main_renamed := (coalesce(v_character.is_main,false) or v_character.main_character_id is not distinct from v_character.id)');
 execute replace(d,anchor,$replacement$character_name = v_name,
         main_character_name = case when v_main_renamed then v_name else main_character_name end,
         corrected = true,$replacement$);
end $patch$;
do $patch$
declare d text;
begin
 d:=pg_get_functiondef('private.kinojo_list_verified_alias_v20261009(integer,text,text,text)'::regprocedure);
 if strpos(d,'h.source=''CHAR_KEY_RECOVERY''')=0 then raise exception 'identity source check changed';end if;
 execute replace(d,'h.source=''CHAR_KEY_RECOVERY''','h.source in (''CHAR_KEY_RECOVERY'',''ADMIN_EXACT_CHAR_KEY'',''ADMIN_SERVER_IDENTITY_RECOVERY'')');
end $patch$;
