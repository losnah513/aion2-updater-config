do $$ begin
  if md5(pg_get_functiondef('private.kj_crosscheck()'::regprocedure))<>'3cb5ee00c3d88d784d2e735d3e89f5c4' then
    raise exception 'Review existing crosscheck before replacing it';
  end if;
end $$;
alter table private.kj_patch_watch add column secondary_started_at timestamptz;
-- Read either the time-labelled west/east tables or the original A/B/C rows.
create function private.kj_secondary_slots(page text)
returns table(slot_min int, servers text[]) language plpgsql immutable
set search_path=pg_catalog as $$
declare
  section text;
  heading text[];
  cells text[];
  tables_found int:=0;
begin
  for section in select regexp_split_to_table(page,'</table>','i') loop
    heading:=regexp_match(section,
      '<strong[^>]*>\s*([01]?[0-9]|2[0-3])시(?:\s*([0-5]?[0-9])분)?\s*시작\s*\(14개\s*서버\)\s*</strong>\s*</p>\s*<table[^>]*>\s*(?:<thead[^>]*>\s*)?<tr[^>]*>\s*<th[^>]*>서부</th>\s*<th[^>]*>동부</th>','i');
    if heading is null then continue; end if;
    tables_found:=tables_found+1;
    slot_min:=heading[1]::int*60+coalesce(heading[2]::int,0);
    servers:='{}';
    for cells in select regexp_matches(section,
      '<tr[^>]*>\s*<td[^>]*>\s*([가-힣]+)\s*</td>\s*<td[^>]*>\s*([가-힣]+)\s*</td>\s*(?:<td[^>]*>[^<]*</td>\s*)?</tr>','gi') loop
      servers:=servers||cells;
    end loop;
    return next;
  end loop;
  if tables_found>0 then return; end if;
  for cells in select regexp_matches(page,
    '<tr[^>]*>\s*<td[^>]*>([ABC])</td>\s*<td[^>]*>((?:[01][0-9]|2[0-3]):[0-5][0-9])</td>\s*<td[^>]*>((?:[01][0-9]|2[0-3]):[0-5][0-9])</td>\s*<td[^>]*>([^<]+)</td>\s*</tr>','gi') loop
    if cells[2]<>cells[3] then raise exception 'split schedule'; end if;
    slot_min:=left(cells[2],2)::int*60+right(cells[2],2)::int;
    servers:=regexp_split_to_array(trim(cells[4]),'\s*,\s*');
    return next;
  end loop;
end $$;
revoke all on function private.kj_secondary_slots(text) from public,anon,authenticated;

create function private.kj_secondary_matches(page text, cal jsonb)
returns boolean language plpgsql immutable set search_path=pg_catalog as $$
declare
  s record;
  g jsonb;
  times int[]:='{}';
  seen text[]:='{}';
  matched boolean:=true;
begin
  for s in select * from private.kj_secondary_slots(page) loop
    if cardinality(s.servers)<>14 or s.slot_min=any(times) then raise exception 'secondary format'; end if;
    times:=times||s.slot_min;
    seen:=seen||s.servers;
    select elem into g from jsonb_array_elements(cal->'groups') with ordinality a(elem,ord)
      where (cal->'match'->>(ord::int-1))::int=s.slot_min;
    if g is null or jsonb_array_length(g)<>14 then matched:=false; continue; end if;
    for i in 0..6 loop
      if not exists(select 1 from generate_series(0,6) j
        where array[g->>(2*i),g->>(2*i+1)] @> s.servers[2*j+1:2*j+2])
      then matched:=false; end if;
    end loop;
  end loop;
  if cardinality(times)<>3 or (select count(distinct x) from unnest(seen)x)<>42 then
    raise exception 'secondary incomplete';
  end if;
  return matched;
end $$;
revoke all on function private.kj_secondary_matches(text,jsonb) from public,anon,authenticated;

create or replace function private.kj_crosscheck()
returns void language plpgsql set search_path=pg_catalog,private as $$
declare
  w private.kj_patch_watch%rowtype;
  c private.kj_mobile_calendar%rowtype;
  page text; path text; status text; matched boolean;
  kst_day date:=(now() at time zone 'Asia/Seoul')::date;
  http_status int; timed_out boolean;
begin
  select * into strict w from private.kj_patch_watch where id for update;
  select * into strict c from private.kj_mobile_calendar where singleton;

  -- 10:18, 10:19 and 10:20 KST are steps of a single run. Never consume yesterday's pg_net ID.
  if (w.secondary_started_at at time zone 'Asia/Seoul')::date is distinct from kst_day then
    update private.kj_patch_watch set secondary_started_at=now(),secondary_url=null,
      secondary_request=net.http_get(url:='https://manlepnote.com/aion2/news',timeout_milliseconds:=16000)
    where id;
    return;
  end if;
  if w.secondary_request is null then return; end if;
  if w.secondary_url is not null and right(w.secondary_url,8)<c.matched then
    update private.kj_patch_watch set secondary='이전 자료 · 비교 생략 ('||right(w.secondary_url,8)||')',secondary_request=null where id;
    return;
  end if;
  select r.content,r.status_code,r.timed_out into page,http_status,timed_out
    from net._http_response r where r.id=w.secondary_request;
  if not found then raise exception '응답 없음'; end if;
  if timed_out then raise exception '응답 시간 초과'; end if;
  if http_status is distinct from 200 then raise exception 'HTTP %',coalesce(http_status::text,'연결 실패'); end if;
  if page is null or octet_length(page)>=2000000 then raise exception '응답 크기 오류'; end if;
  if w.secondary_url is null then
    select u into path from (
      select substring(x from 'href="(/aion2/news/(?:server|issue)/[a-z0-9-]+-[0-9]{8})"') u
      from (select left(split_part(z,'</a>',1),5000) x from regexp_split_to_table(page,'<a ') z where z like '%</a>%') b
      where x ~ '서버\s*매칭' and x ~ '(어비스|아티팩트|그룹|점령전|나흐마)'
    ) a where u is not null and right(u,8)<=to_char(kst_day,'YYYYMMDD')
    order by right(u,8) desc,(u like '/aion2/news/server/%') desc,u limit 1;
    if path is null then raise exception '매칭 기사 없음'; end if;
    if right(path,8)<c.matched then
      update private.kj_patch_watch set secondary_url=path,secondary='이전 자료 · 비교 생략 ('||right(path,8)||')',secondary_request=null where id;
      return;
    end if;
    update private.kj_patch_watch set secondary_url=path,
      secondary_request=net.http_get(url:='https://manlepnote.com'||path,timeout_milliseconds:=16000) where id;
    return;
  end if;
  matched:=private.kj_secondary_matches(page,c.calendar);
  status:=case when matched then '42개 서버 일치' else '매칭표 불일치 · 공식 일정 유지' end||' ('||right(w.secondary_url,8)||')';
  if not matched and status is distinct from w.secondary then perform private.kj_patch_alert('failure','만렙노트 '||status); end if;
  update private.kj_patch_watch set secondary=status,secondary_request=null where id;
exception when others then
  status:='비교 실패 ('||case when sqlstate='P0001' then left(sqlerrm,60) else sqlstate end||')';
  if w.secondary is distinct from status then
    perform private.kj_patch_alert('failure','만렙노트 매칭표 확인 실패 · 공식 일정 유지');
  end if;
  update private.kj_patch_watch set secondary=status,secondary_request=null where id;
end $$;
