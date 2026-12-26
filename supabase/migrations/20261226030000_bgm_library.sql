-- Only READY songs with both visibility flags enabled enter the web playlist.
-- A newly uploaded file stays unlisted until its metadata is committed.
create table private.kinojo_bgm_library (
 singleton boolean primary key default true check (singleton),
 revision bigint not null default 1,
 data jsonb not null
);
alter table private.kinojo_bgm_library enable row level security;
revoke all on private.kinojo_bgm_library from public, anon, authenticated;
insert into private.kinojo_bgm_library(data)
select jsonb_build_object(
 'cats','[{"id":"a","name":"아이온2","public":true},{"id":"g","name":"일반","public":true}]'::jsonb,
 'settings','{"main":"a","choose":true,"all":true,"remember":true,"shuffle":true}'::jsonb,
 'tracks',coalesce(jsonb_object_agg(id,jsonb_build_object('cat','a','public',true,'skip',false,'tags','[]'::jsonb,'classes','[]'::jsonb)),'{}')
) from private.kinojo_home_bgm where state='READY';

create function public.kinojo_bgm_library_v1(p_session_token text, p_revision bigint default null, p_data jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog set lock_timeout='2s' set statement_timeout='5s' as $fn$
declare
 actor jsonb;
 lib private.kinojo_bgm_library%rowtype;
 cats jsonb;
 tags jsonb;
 songs jsonb;
 item jsonb;
begin
 begin
   actor := public.kinojo_web_admin_actor_v323(p_session_token);
 exception when raise_exception then
   return jsonb_build_object('ok',false,'code','ADMIN_ACCESS_REQUIRED');
 end;
 if coalesce((actor->>'level')::integer,0)<3 then
   return jsonb_build_object('ok',false,'code','ADMIN_ACCESS_REQUIRED');
 end if;
 if p_data is not null then
   select * into strict lib from private.kinojo_bgm_library where singleton for update;
   if lib.revision is distinct from p_revision then
     return jsonb_build_object('ok',false,'code','CONFLICT');
   end if;
   cats:=p_data->'cats';
   tags:=p_data->'tags';
   songs:=p_data->'tracks';
   if octet_length(p_data::text)>262144 or not (p_data ?& array['cats','settings','tags','kinds','tracks'])
     or jsonb_typeof(p_data->'kinds') <> 'object' or jsonb_typeof(songs)<>'object'
     or jsonb_typeof(tags)<>'array' or jsonb_typeof(cats)<>'array'
     or exists(select from unnest(array['choose','all','remember','shuffle']) k
       where jsonb_typeof(p_data->'settings'->k) is distinct from 'boolean')
     or not exists(select from jsonb_array_elements(cats) c where c->>'id'=p_data#>>'{settings,main}' and c->'public'='true')
     or exists(select from jsonb_array_elements(cats) c where not (c ?& array['id','name','public'])
       or jsonb_typeof(c->'public')<>'boolean' or jsonb_typeof(c->'id')<>'string' or c->>'id' !~ '^[a-z0-9]{1,40}$'
       or jsonb_typeof(c->'name')<>'string' or length(trim(c->>'name')) not between 1 and 32)
     or jsonb_array_length(cats)<>(select count(distinct c->>'id') from jsonb_array_elements(cats)c)
     or jsonb_array_length(cats)<>(select count(distinct lower(trim(c->>'name'))) from jsonb_array_elements(cats)c)
     or exists(select from jsonb_array_elements(tags) v where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and 24)
     or jsonb_array_length(tags)<>(select count(distinct lower(trim(v))) from jsonb_array_elements_text(tags)v)
     or exists(select from private.kinojo_home_bgm b where b.state='READY'
         and (lib.data->'tracks') ? b.id::text and not (songs ? b.id::text))
     or exists(select from jsonb_each(songs) s where not exists(select from private.kinojo_home_bgm b where b.id::text=s.key and b.state='READY'))
   then raise exception 'INVALID_LIBRARY'; end if;
   for item in select value from jsonb_each(songs) loop
     if not (item ?& array['cat','public','skip','tags','classes'])
       or jsonb_typeof(item->'public')<>'boolean' or jsonb_typeof(item->'skip')<>'boolean'
       or not exists(select from jsonb_array_elements(cats)c where c->'id'=item->'cat')
       or jsonb_typeof(item->'tags')<>'array' or jsonb_typeof(item->'classes')<>'array'
       or jsonb_array_length(item->'tags')>10 or not (tags @> (item->'tags'))
       or not ('["검성","수호성","살성","궁성","마도성","정령성","치유성","호법성","권성"]'::jsonb @> (item->'classes'))
       or jsonb_array_length(item->'tags')<>(select count(distinct v) from jsonb_array_elements_text(item->'tags')v)
       or jsonb_array_length(item->'classes')<>(select count(distinct v) from jsonb_array_elements_text(item->'classes')v)
     then raise exception 'INVALID_TRACK_TAGS'; end if;
   end loop;
   update private.kinojo_bgm_library set data=p_data,revision=revision+1 where singleton returning * into lib;
 else
   select * into strict lib from private.kinojo_bgm_library where singleton;
 end if;
 return jsonb_build_object('ok',true,'revision',lib.revision,'library',lib.data);
end;
$fn$;
revoke all on function public.kinojo_bgm_library_v1(text,bigint,jsonb) from public;
grant execute on function public.kinojo_bgm_library_v1(text,bigint,jsonb) to anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kinojo_home_bgm_v1(p_action text, p_session_token text DEFAULT NULL::text, p_track jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
 SET statement_timeout TO '5s'
 SET lock_timeout TO '2s'
AS $function$
declare
  v_actor jsonb;
  v_id uuid;
  v_row private.kinojo_home_bgm%rowtype;
begin
  if p_action = 'playlist' then
    return jsonb_build_object('ok',true,'tracks',coalesce((
      select jsonb_agg(jsonb_build_object('id',id,'title',title,'extension',extension,'hasLyrics',lyrics_lrc is not null,'playCount',play_count,'instSlot',inst_slot,'instVersion',inst_version,'youtubeId',youtube_id)
                       order by sort_order,created_at,id)
      from private.kinojo_home_bgm b where state='READY'
        and exists(
          select from private.kinojo_bgm_library l, jsonb_array_elements(l.data->'cats') c
          where l.data->'tracks'->b.id::text->'public'='true'
          and c->'id'=l.data->'tracks'->b.id::text->'cat' and c->'public'='true'
        )
    ),'[]'::jsonb));
  end if;

  if p_action = 'record-play' then
    update private.kinojo_home_bgm
      set play_count=play_count+1
      where id=(p_track->>'id')::uuid and state='READY'
      returning * into v_row;
    if not found then
      return jsonb_build_object('ok',false,'code','TRACK_UNAVAILABLE');
    end if;
    return jsonb_build_object('ok',true,'playCount',v_row.play_count);
  end if;

  if p_action = 'lyrics' then
    select * into v_row from private.kinojo_home_bgm
      where id=(p_track->>'id')::uuid and state='READY';
    if not found then
      return jsonb_build_object('ok',false,'code','TRACK_UNAVAILABLE');
    end if;
    return jsonb_build_object('ok',true,'lyrics',v_row.lyrics_lrc);
  end if;

  begin
    v_actor := public.kinojo_web_admin_actor_v323(p_session_token);
  exception when raise_exception then
    return jsonb_build_object('ok',false,'code','ADMIN_ACCESS_REQUIRED');
  end;
  if coalesce((v_actor->>'level')::integer,0) < 3 then
    return jsonb_build_object('ok',false,'code','ADMIN_ACCESS_REQUIRED');
  end if;
  if p_action = 'list' then
    return jsonb_build_object('ok',true,'tracks',coalesce((
      select jsonb_agg((to_jsonb(t) - 'lyrics_lrc') || jsonb_build_object('hasLyrics',lyrics_lrc is not null,'canDelete',
                        state<>'UPLOADING' or created_at < now()-interval '5 minutes')
                        order by sort_order,created_at,id)
      from private.kinojo_home_bgm t
    ),'[]'::jsonb));
  end if;
  if p_action = 'authorize' then
    return jsonb_build_object('ok',true);
  end if;

  v_id := (p_track->>'id')::uuid;
  if p_action = 'reserve-inst' then
    update private.kinojo_home_bgm
      set inst_pending=(p_track->>'version')::uuid, inst_pending_at=clock_timestamp()
      where id=v_id and state='READY'
        and (inst_pending_at is null or inst_pending_at < clock_timestamp()-interval '2 minutes')
      returning * into v_row;
    if not found then
      return jsonb_build_object('ok',false,'code','INST_UNAVAILABLE');
    end if;
    return jsonb_build_object('ok',true,'slot',3-coalesce(v_row.inst_slot,2));
  elsif p_action = 'publish-inst' then
    update private.kinojo_home_bgm
      set inst_slot=3-coalesce(inst_slot,2), inst_version=inst_pending, inst_pending=null, inst_pending_at=null
      where id=v_id and state='READY' and inst_pending=(p_track->>'version')::uuid
      returning * into v_row;
  elsif p_action = 'cancel-inst' then
    update private.kinojo_home_bgm
      set inst_pending=null, inst_pending_at=null
      where id=v_id and inst_pending=(p_track->>'version')::uuid;
    return jsonb_build_object('ok',true);
  elsif p_action = 'reserve' then
    perform pg_advisory_xact_lock(782336201);
    if (select count(*) from private.kinojo_home_bgm) >= 20 then
      return jsonb_build_object('ok',false,'code','TRACK_LIMIT');
    end if;
    insert into private.kinojo_home_bgm(id,extension,title,bytes,sort_order,state)
      values(v_id,p_track->>'extension',btrim(p_track->>'title'),
             (p_track->>'bytes')::integer,coalesce((select least(9999,max(sort_order)+1) from private.kinojo_home_bgm),1),
             'UPLOADING') returning * into v_row;
  elsif p_action = 'publish' then
    update private.kinojo_home_bgm set state='READY' where id=v_id and state='UPLOADING'
      returning * into v_row;
  elsif p_action = 'update' then
    update private.kinojo_home_bgm set title=btrim(p_track->>'title'),sort_order=(p_track->>'sort_order')::integer,
          youtube_id=case when p_track ? 'youtube_id' then p_track->>'youtube_id' else youtube_id end
      where id=v_id and state='READY' returning * into v_row;
  elsif p_action = 'update-lyrics' then
    if octet_length(coalesce(p_track->>'lyrics','')) > 24576 then
      return jsonb_build_object('ok',false,'code','INVALID_LYRICS');
    end if;
    update private.kinojo_home_bgm set lyrics_lrc=nullif(btrim(p_track->>'lyrics'),'')
      where id=v_id and state='READY' returning * into v_row;
  elsif p_action = 'begin-delete' then
    update private.kinojo_home_bgm set state='DELETING'
      where id=v_id and (state<>'UPLOADING' or created_at < now()-interval '5 minutes')
        and (inst_pending_at is null or inst_pending_at < clock_timestamp()-interval '2 minutes')
      returning * into v_row;
  elsif p_action = 'finish-delete' then
    delete from private.kinojo_home_bgm where id=v_id and state='DELETING';
    return jsonb_build_object('ok',true);
  else
    return jsonb_build_object('ok',false,'code','INVALID_ACTION');
  end if;
  if v_row.id is null then
    return jsonb_build_object('ok',false,'code','TRACK_UNAVAILABLE');
  end if;
  return jsonb_build_object('ok',true,'track',(to_jsonb(v_row) - 'lyrics_lrc') || jsonb_build_object('hasLyrics',v_row.lyrics_lrc is not null));
end;
$function$
;
