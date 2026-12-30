begin;
-- Keep v2 available for rollback. A retry must never reverse the requested state.
create function public.kinojo_bgm_hearts_v3(p_device uuid,p_session_token text,p_vote uuid,p_remove text)
returns jsonb language plpgsql security definer set search_path=pg_catalog
set statement_timeout='5s' set lock_timeout='2s' as $$
declare
 actor jsonb;
 member_key bigint;
 permitted boolean := true;
 visible_ids uuid[];
begin
 if p_remove is not null and (p_vote is null or p_remove not in ('member','device')) then
   return jsonb_build_object('ok',false,'code','INVALID_INPUT');
 end if;
 if p_session_token is not null then
   actor := public.kinojo_web_session_validate_v320(p_session_token,false);
   if actor->>'ok'='true' then
     member_key := (actor#>>'{profile,id}')::bigint;
     permitted := coalesce((actor#>>'{profile,canLike}')::boolean,false);
   end if;
   if member_key is null and p_vote is not null then
     return jsonb_build_object('ok',false,'code','SESSION_EXPIRED');
   end if;
 end if;
 select array_agg(b.id) into visible_ids
 from private.kinojo_home_bgm b cross join private.kinojo_bgm_library l
 cross join lateral (select l.data->'tracks'->(b.id::text) m) t
 where l.singleton and b.state='READY' and m->'public'='true'
   and exists(select from jsonb_array_elements(l.data->'cats') c
              where c->>'id'=m->>'cat' and c->'public'='true');
 if p_vote is not null then
   if p_device is null or not permitted then
     return jsonb_build_object('ok',false,'code','LIKE_UNAVAILABLE');
   end if;
   perform 1 from private.kinojo_home_bgm where id=p_vote and id=any(visible_ids) and state='READY' for update;
   if not found then return jsonb_build_object('ok',false,'code','TRACK_UNAVAILABLE'); end if;
   if p_remove is null then
     insert into private.kinojo_bgm_heart(track_id,device_key,member_id)
     values(p_vote,sha256(convert_to(p_device::text||':'||p_vote::text,'UTF8')),member_key)
     on conflict do nothing;
     if found then
       update private.kinojo_home_bgm set like_count=like_count+1 where id=p_vote;
     end if;
   else
     -- A device may retract its anonymous vote only. A member vote follows the verified account.
     delete from private.kinojo_bgm_heart
       where track_id=p_vote and (
         (p_remove='member' and member_id=member_key) or
         (p_remove='device' and member_id is null and
          device_key=sha256(convert_to(p_device::text||':'||p_vote::text,'UTF8')))
       );
     if found then
       update private.kinojo_home_bgm set like_count=greatest(0,like_count-1) where id=p_vote;
     end if;
   end if;
 end if;
 return jsonb_build_object('ok',true,'member',member_key is not null,
   'available',permitted and p_device is not null and (p_session_token is null or member_key is not null),
   'items',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'count',b.like_count,
    'liked',d.track_id is not null or a.track_id is not null,'mine',a.track_id is not null,
    'undo',case when a.track_id is not null then 'member'
                when d.track_id is not null and d.member_id is null then 'device' end))
    from private.kinojo_home_bgm b
    left join private.kinojo_bgm_heart d on d.track_id=b.id and d.device_key=sha256(convert_to(p_device::text||':'||b.id::text,'UTF8'))
    left join private.kinojo_bgm_heart a on a.track_id=b.id and a.member_id=member_key
    where b.id=any(visible_ids) and b.state='READY'),'[]'::jsonb));
end;
$$;
revoke all on function public.kinojo_bgm_hearts_v3(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.kinojo_bgm_hearts_v3(uuid,text,uuid,text) to service_role;
commit;
