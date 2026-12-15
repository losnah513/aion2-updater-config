-- Temporary public skill results only. Never add guest lookups to character_master.
create table private.arcana_guest (
 id uuid primary key default gen_random_uuid(), server_id int not null, name text not null,
 state text not null default 'running', label text not null default '공식 홈페이지에서 캐릭터를 찾고 있어요.',
 snapshot jsonb, expires timestamptz not null default now()+interval '150 seconds',
 unique(server_id,name)
);
revoke all on private.arcana_guest from public,anon,authenticated;
alter table private.arcana_guest enable row level security;

create function public.arcana_guest_begin(p_server text,p_name text,p_start boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog,pg_temp as $$
declare sid int; j private.arcana_guest; claimed boolean:=false;
begin
 select server_id into sid from public.server_master where is_active and
 (server_name=p_server or server_short_name=p_server or (server_id=2021 and p_server='할겐'))
 order by (server_name=p_server) desc,server_id limit 1;
 if sid is null then return jsonb_build_object('ok',false,'message','서버 이름을 확인해 주세요. 예) 고데기[지켈]'); end if;
 if p_start then
  perform pg_advisory_xact_lock(hashtext('arcana_guest_begin'));

 end if;
 select * into j from private.arcana_guest where server_id=sid and name=lower(p_name) and expires>now();
 if not found then
  if not p_start then return jsonb_build_object('ok',false,'message','조회 시간이 초과됐어요. 다시 시도해 주세요.'); end if;
  if (select count(*) from private.arcana_guest where state='running' and expires>now())>=3 then
   return jsonb_build_object('ok',false,'message','공식 조회가 몰리고 있어요. 잠시 후 다시 시도해 주세요.');
  end if;
  insert into private.arcana_guest(server_id,name) values(sid,lower(p_name)) on conflict(server_id,name) do update set id=excluded.id,state=excluded.state,label=excluded.label,expires=excluded.expires,snapshot=null returning * into j;
  claimed:=true;
 end if;
 return jsonb_build_object('ok',true,'claimed',claimed,'id',j.id,'serverId',sid,'state',j.state,'label',j.label,'snapshot',j.snapshot);
end $$;

create function public.arcana_guest_progress(p_id uuid,p_label text,p_state text default 'running',p_snapshot jsonb default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog,pg_temp as $$
begin
 update private.arcana_guest set label=p_label,state=p_state,snapshot=p_snapshot,
 expires=case p_state when 'completed' then now()+interval '30 minutes' when 'failed' then now()+interval '10 seconds' else expires end
 where id=p_id and state='running' and expires>now();
 return jsonb_build_object('ok',found);
end $$;
revoke all on function public.arcana_guest_begin(text,text,boolean),public.arcana_guest_progress(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.arcana_guest_begin(text,text,boolean),public.arcana_guest_progress(uuid,text,text,jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.kinojo_character_detail_rate_acquire_v302(p_job_id uuid, p_source text DEFAULT 'CHARACTER_DETAIL_REFRESH'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_state public.official_lookup_rate_state%rowtype;
  v_now timestamptz := clock_timestamp();
  v_reserved_at timestamptz;
  v_wait_ms integer := 0;
begin
  if not exists(select 1 from public.character_detail_refresh_jobs where id=p_job_id and status in ('queued','running','waiting'))
     and not exists(select 1 from private.arcana_guest where id=p_job_id and state='running' and expires>now()) then
    return jsonb_build_object('ok',false,'code','DETAIL_JOB_NOT_ACTIVE','message','활성 상세 갱신 작업이 아닙니다.');
  end if;

  insert into public.official_lookup_rate_state(provider) values('plaync') on conflict(provider) do nothing;
  select * into v_state from public.official_lookup_rate_state where provider='plaync' for update;

  if v_state.paused_until is not null and v_state.paused_until>v_now then
    v_wait_ms:=greatest(1,ceil(extract(epoch from (v_state.paused_until-v_now))*1000)::integer);
    return jsonb_build_object('ok',true,'allowed',false,'rateLimited',true,'waitMs',v_wait_ms,'pausedUntil',v_state.paused_until,'retryAfterSeconds',greatest(1,ceil(v_wait_ms/1000.0)::integer),'message','PLAYNC 요청 제한 대기 중입니다.');
  end if;

  v_reserved_at:=greatest(coalesce(v_state.next_request_at,v_now),v_now);
  v_wait_ms:=greatest(0,ceil(extract(epoch from (v_reserved_at-v_now))*1000)::integer);
  update public.official_lookup_rate_state
     set paused_until=null,next_request_at=v_reserved_at+interval '700 milliseconds',
         last_session_id=p_job_id::text,last_source=left(coalesce(nullif(trim(p_source),''),'CHARACTER_DETAIL_REFRESH'),120),updated_at=now()
   where provider='plaync';
  return jsonb_build_object('ok',true,'allowed',true,'rateLimited',false,'waitMs',v_wait_ms,'reservedAt',v_reserved_at,'minIntervalMs',700);
end;
$function$
;