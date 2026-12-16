-- Private collector. Each invocation needs a one-time ticket and service-role RPC.
set local lock_timeout='3s';
create table private.kj_feed (
 id boolean primary key default true check(id), enabled boolean not null default false,
 prefs jsonb not null default '{"shugo":true,"agro":false,"kaira":false,"pause":false}',
 data jsonb not null default '{}', checked timestamptz, due timestamptz default now(),
 ticket uuid, leased boolean default false, failures int default 0,
 last_err text, held_at timestamptz, alert jsonb, alert_slot timestamptz
);
insert into private.kj_feed(id) values(true);
revoke all on private.kj_feed from public,anon,authenticated;
create function private.kj_blocked(d jsonb,t timestamptz) returns boolean language sql stable
set search_path=pg_catalog as $$
 select exists(select 1 from jsonb_array_elements(d->'items') j
 where j->>'phase' in ('planned','extended','active') and
 (j->>'phase'='active' or (j->>'start')::timestamptz<=t))
$$;
create function private.kj_games(t timestamptz,p jsonb) returns jsonb language sql stable
set search_path=pg_catalog as $$
 select to_jsonb(array_remove(array[
 case when (p->>'shugo')::boolean then '슈고 페스타' end,
 case when (p->>'agro')::boolean and h in (9,21) then '정령왕 아그로' end,
 case when (p->>'kaira')::boolean and h in (1,9,13,21) then '감시자 카이라' end],null))
 from (select extract(hour from t at time zone 'Asia/Seoul') h) x
$$;
create function private.kj_feed_tick() returns void language plpgsql security definer set search_path=pg_catalog,private as $$
declare s private.kj_feed%rowtype; t timestamptz:=clock_timestamp(); target timestamptz:=date_trunc('hour',t)+interval '1 hour'; k uuid;
begin
 select * into strict s from private.kj_feed where id for update;
 if not s.enabled then return;end if;
 if extract(minute from t)=55 and s.alert_slot is distinct from target
   and s.checked>t-interval '150 seconds' and s.failures=0 and not (s.prefs->>'pause')::boolean
   and not private.kj_blocked(s.data,target) then
   update private.kj_feed set alert_slot=target,alert=private.kj_games(target,s.prefs) where id;
 end if;
 if s.due>t then return;end if;
 k:=gen_random_uuid();
 update private.kj_feed set ticket=k,leased=false,due=t+interval '65 seconds' where id;
 perform net.http_post(url:='https://josvoltpktvwysrasffq.supabase.co/functions/v1/aion2-notice-sync',
   body:=jsonb_build_object('ticket',k),timeout_milliseconds:=26000);
end $$;
create function public.kj_feed_take(p_ticket uuid) returns jsonb language sql security definer set search_path=pg_catalog,private as $$
 update private.kj_feed set leased=true where id and enabled and ticket=p_ticket and not leased and due>now()
 returning data
$$;
create function public.kj_feed_finish(p_ticket uuid,p_data jsonb,p_delay int,p_error text) returns boolean
language plpgsql security definer set search_path=pg_catalog,private as $$
begin
 update private.kj_feed set data=coalesce(p_data,data),ticket=null,leased=false,
   checked=case when p_error is null then now() else checked end,last_err=left(p_error,60),
   failures=case when p_error is null then 0 else least(7,failures+1) end,
   due=now()+make_interval(secs=>case when p_error is null then greatest(20,least(120,p_delay)-10)
       else greatest(least(3600,60*(2^failures)::int),p_delay) end)
 where id and enabled and leased and ticket=p_ticket and due>now();
 return found;
end $$;
revoke all on function private.kj_feed_tick(),private.kj_blocked(jsonb,timestamptz),private.kj_games(timestamptz,jsonb),public.kj_feed_take(uuid),public.kj_feed_finish(uuid,jsonb,int,text) from public,anon,authenticated;
grant execute on function public.kj_feed_take(uuid),public.kj_feed_finish(uuid,jsonb,int,text) to service_role;
create function public.kj_aion_feed() returns jsonb language sql stable security definer set search_path=pg_catalog,private as $$
 select jsonb_build_object('checked',checked,'now',now(),'prefs',prefs,'stale',not enabled or checked is null or failures>0 or checked<now()-interval '150 seconds',
 'items',coalesce((select jsonb_agg(j - 'hash' - 'readAt' order by (j->>'phase' in ('active','extended','planned')) desc nulls last,j->>'posted' desc)
 from jsonb_array_elements(data->'items') j where j->>'phase' in ('active','extended','planned') or (j->>'posted')::timestamptz>now()-interval '14 days'),'[]'::jsonb),
 'held',held_at,'blocked',private.kj_blocked(data,now()),'events',data->'events',
 'alert',case when enabled and failures=0 and checked>now()-interval '150 seconds' and not (prefs->>'pause')::boolean
 and alert_slot>now() and not private.kj_blocked(data,alert_slot) and jsonb_array_length(alert)>0
 then jsonb_build_object('at',alert_slot,'games',(select jsonb_agg(x) from jsonb_array_elements_text(alert) x where private.kj_games(alert_slot,prefs)?x)) end)
 from private.kj_feed where id
$$;
revoke all on function public.kj_aion_feed() from public;
grant execute on function public.kj_aion_feed() to anon,authenticated,service_role;
create function public.kj_aion_pref(p_session_token text,p_key text,p_value boolean) returns boolean
language plpgsql security definer set search_path=pg_catalog,private as $$
begin
 if coalesce((public.kinojo_web_admin_actor_v323(p_session_token)->>'level')::int,0)<5 or p_key is null or p_key not in ('shugo','agro','kaira','pause') or p_value is null then return false; end if;
 update private.kj_feed set prefs=jsonb_set(prefs,array[p_key],to_jsonb(p_value)) where id;
 return true;
end $$;
revoke all on function public.kj_aion_pref(text,text,boolean) from public;
grant execute on function public.kj_aion_pref(text,text,boolean) to anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.kj_claim(p_token text, p_retry uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare r jsonb; old_id text; slot_id text; kst timestamp:=now() at time zone 'Asia/Seoul';
begin
 perform pg_advisory_xact_lock(555,612);
 if p_retry is not null then
  select prior into old_id from private.kj_retry_queue where request_id=p_retry and requested>now()-interval '3 minutes' and claimed is null for update;
  if not found then return '{"ok":false}'::jsonb;end if;
 else
  select to_char(kst,'YYYY-MM-DD')||' '||t into slot_id from public.kinojo_server_automation_settings s cross join lateral jsonb_array_elements_text(s.schedule_kst) t
   where automation_key='character_refresh' and kst-(kst::date+t::time) between interval '0' and interval '4 minutes';
  if slot_id is null or exists(select 1 from private.kj_attempt where slot=slot_id) then return '{"ok":true,"skipped":true,"code":"NO_DUE_SLOT"}'::jsonb;end if;
 end if;
 -- Protect new automatic sessions only. Never interrupt a running lookup.
 if p_retry is null and exists(select 1 from private.kj_feed f where f.id and f.enabled and f.failures=0
   and f.checked>now()-interval '150 seconds' and private.kj_blocked(f.data,now())
   and exists(select 1 from jsonb_array_elements(f.data->'items') j where j->>'phase' in ('active','planned','extended')
     and coalesce((j->>'start')::timestamptz,(j->>'updated')::timestamptz) between now()-interval '12 hours' and now())) then
   update private.kj_feed set held_at=now() where id;
   return '{"ok":true,"skipped":true,"code":"GAME_MAINTENANCE"}'::jsonb;
 end if;
 r:=public.kinojo_automation_cron_claim_v377(p_token,'character_refresh');
 if r->>'claimed'='true' then
  insert into private.kj_attempt(run_id,slot,retry_of) values(r->>'runId',slot_id,old_id);
  update private.kj_retry_queue set claimed=r->>'runId' where request_id=p_retry;
 end if;
 return r;
end $function$;
select cron.schedule('kinojo-aion-feed','30 seconds','select private.kj_feed_tick()');
notify pgrst,'reload schema';
