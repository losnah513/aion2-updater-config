-- One-time conversion. Retain only the old priorities for rollback.
set local lock_timeout = '3s';
select pg_advisory_xact_lock(782336201);
lock table private.kinojo_home_bgm in share row exclusive mode;
create table private.kinojo_bgm_priority_backup as
  select id, sort_order, row_number() over (order by created_at,id)::int as assigned
  from private.kinojo_home_bgm;
revoke all on private.kinojo_bgm_priority_backup from public, anon, authenticated;
update private.kinojo_home_bgm b set sort_order=p.assigned
from private.kinojo_bgm_priority_backup p
where b.id=p.id and b.sort_order is distinct from p.assigned;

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
    -- Keep the legacy tracks array limited to the default queue.
    return (
      with lib as (
        select data->'tracks' as meta, data->'cats' as cats, data->'settings' as prefs
        from private.kinojo_bgm_library where singleton
      ), categories as (
        select c->>'id' cat, c->>'name' label, ord
        from lib, jsonb_array_elements(cats) with ordinality a(c,ord)
        where c->'public'='true'
      ), visible as (
        select b.sort_order,b.created_at,b.id, c.cat, md5(b.lyrics_lrc) as lyric_version,
          (select version from private.kinojo_home_bgm_covers where track_id=b.id) as cover_version, m->'skip'='true' as skipped,
          jsonb_build_object('id',b.id,'title',title,'extension',extension,'hasLyrics',lyrics_lrc is not null,
            'playCount',play_count,'instSlot',inst_slot,'instVersion',inst_version,'youtubeId',youtube_id,
            'cat',c.cat,'skip',m->'skip','tags',m->'tags','classes',m->'classes') as song
        from private.kinojo_home_bgm b cross join lib
        cross join lateral (select meta->(b.id::text) as m) metadata
        join categories c on c.cat=m->>'cat'
        where state='READY' and m->'public'='true'
          and (c.cat=prefs->>'main' or prefs->'choose'='true' or prefs->'all'='true')
      )
      select jsonb_build_object('ok',true,
        'settings',jsonb_build_object('main',prefs->'main','choose',prefs->'choose',
          'all',prefs->'all','remember',prefs->'remember','shuffle',prefs->'shuffle'),
        'categories',coalesce((select jsonb_agg(jsonb_build_object('id',cat,'name',label) order by ord)
          from categories where cat=prefs->>'main' or prefs->'choose'='true' or prefs->'all'='true'),'[]'::jsonb),
        'tracks',coalesce((select jsonb_agg(song order by sort_order desc,created_at desc,id desc)
          from visible where cat=prefs->>'main' and not skipped),'[]'::jsonb),
        'library',coalesce((select jsonb_agg(song || jsonb_build_object(
          'lyricsVersion',lyric_version,'coverVersion',cover_version) order by sort_order desc,created_at desc,id desc) from visible),'[]'::jsonb))
      from lib
    );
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
                        order by sort_order desc,created_at desc,id desc)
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
    -- At the input limit, preserve relative priority and free the next number.
    if exists (select from private.kinojo_home_bgm where sort_order=9999) then
      with ranked as (
        select id,row_number() over (order by sort_order,created_at,id)::int as n
        from private.kinojo_home_bgm
      )
      update private.kinojo_home_bgm b set sort_order=r.n from ranked r where b.id=r.id;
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
$function$;
