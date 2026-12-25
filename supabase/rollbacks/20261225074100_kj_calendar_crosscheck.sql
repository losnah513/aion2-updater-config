-- Restore only the previous secondary source logic. The official schedule is untouched.
CREATE OR REPLACE FUNCTION private.kj_crosscheck()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare w private.kj_patch_watch%rowtype; c private.kj_mobile_calendar%rowtype; page text; path text; status text; parts text[]; names text[]; n int:=0; matched boolean:=true; seen text[]:='{}'; mt int; g jsonb;
begin
 select * into strict w from private.kj_patch_watch where id for update;
 select * into strict c from private.kj_mobile_calendar where singleton;
 if w.secondary_request is null then
  update private.kj_patch_watch set secondary_url=null,secondary_request=net.http_get(url:='https://manlepnote.com/aion2/news',timeout_milliseconds:=16000) where id;
  return;
 end if;
 if w.secondary_url is not null and right(w.secondary_url,8) ~ '^[0-9]{8}$' and right(w.secondary_url,8)<c.matched then
  update private.kj_patch_watch set secondary='이전 자료 · 비교 생략 ('||right(w.secondary_url,8)||')',secondary_request=null where id;
  return;
 end if;
 select content into strict page from net._http_response where id=w.secondary_request and status_code=200 and octet_length(content)<2000000;
 if w.secondary_url is null then
   select u into path from (select substring(x from 'href="(/aion2/news/issue/[a-z0-9-]+-[0-9]{8})"') u from (select left(split_part(z,'</a>',1),5000) x from regexp_split_to_table(page,'<a ') z where z like '%</a>%') b where x ~ '서버\s*매칭' and x ~ '(어비스|아티팩트|그룹)') a where u is not null order by right(u,8) desc limit 1;
  if path is null then raise exception 'no article';end if;
  if right(path,8)<c.matched then
   update private.kj_patch_watch set secondary_url=path,secondary='이전 자료 · 비교 생략 ('||right(path,8)||')',secondary_request=null where id;
   return;
  end if;
  update private.kj_patch_watch set secondary_url=path,secondary_request=net.http_get(url:='https://manlepnote.com'||path,timeout_milliseconds:=16000) where id;
  return;
 end if;
 for parts in select regexp_matches(page,'<tr[^>]*>\s*<td[^>]*>([ABC])</td>\s*<td[^>]*>((?:[01][0-9]|2[0-3]):[0-5][0-9])</td>\s*<td[^>]*>((?:[01][0-9]|2[0-3]):[0-5][0-9])</td>\s*<td[^>]*>([^<]+)</td>\s*</tr>','gi') loop
  n:=n+1; names:=regexp_split_to_array(trim(parts[4]),'\s*,\s*'); seen:=seen||names;
  if cardinality(names)<>14 or parts[2]<>parts[3] then raise exception 'secondary format';end if;
  mt:=left(parts[2],2)::int*60+right(parts[2],2)::int;
  select elem into g from jsonb_array_elements(c.calendar->'groups') with ordinality as groups(elem,ord) where (c.calendar->'match'->>(ord::int-1))::int=mt;
  if g is null or not (g @> to_jsonb(names)) then matched:=false;
  else
   for i in 0..6 loop
    if not exists(select 1 from generate_series(0,6) j where array[g->>(2*i),g->>(2*i+1)] @> names[2*j+1:2*j+2]) then matched:=false;end if;
   end loop;
  end if;
 end loop;
 if n<>3 or (select count(distinct x) from unnest(seen)x)<>42 then raise exception 'secondary incomplete';end if;
 status:=case when matched then '42개 서버 일치' else '매칭표 불일치 · 공식 일정 유지' end||' ('||right(w.secondary_url,8)||')';
 if not matched and status is distinct from w.secondary then perform private.kj_patch_alert('failure','만렙노트 '||status);end if;
 update private.kj_patch_watch set secondary=status,secondary_request=null where id;
exception when others then
 if w.secondary is distinct from '비교 실패' then perform private.kj_patch_alert('failure','만렙노트 매칭표 확인 실패 · 공식 일정 유지');end if;
 update private.kj_patch_watch set secondary='비교 실패',secondary_request=null where id;
end $function$
;
drop function private.kj_secondary_matches(text,jsonb);
drop function private.kj_secondary_slots(text);
alter table private.kj_patch_watch drop column secondary_started_at;
