const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sql=dir=>fs.readFileSync(path.join(__dirname,'..',dir,'20261231043458_kinojo_progress_recovery.sql'),'utf8');
(async()=>{
 const db=new PGlite();
 const value=async query=>(await db.query(query)).rows[0].v;
 const apply=dir=>db.exec('begin;'+sql(dir)+'commit;');
 try{
  await db.exec(`
   create schema private;
   create table public.updater_lock_state(id text,session_id text,is_locked boolean);
   insert into public.updater_lock_state values('global','run',true);
   create table public.official_lookup_rate_state(provider text primary key,paused_until timestamptz,last_http_status int,
     last_retry_after_seconds int,consecutive_429 int,last_source text,next_request_at timestamptz);
   create table public.updater_session_progress_current(session_id text primary key,plaync_rate_gate jsonb,updated_at timestamptz,
     requested_by_member_id bigint, started_at timestamptz,batch_expires_at timestamptz,worker_lease_until timestamptz,
     active boolean default true,session_status text default 'running',job_status text default 'running',batch_status text default 'running',
     handoff jsonb,session_payload jsonb,job_payload jsonb,phases jsonb,progress_payload jsonb,phase_details_v521 jsonb,
     control_state text,queue_meta jsonb,eta_seconds integer,latest_event jsonb,failure_preview jsonb,batch_payload jsonb,
     postprocess jsonb,source_summary jsonb,execution_source text,terminal_at timestamptz);
   insert into public.updater_session_progress_current(session_id,phases) values('run','[1]');
   create function private.kinojo_queue_summary_refresh_core_v422(text) returns void language plpgsql as $$
   begin raise exception 'busy' using errcode='55P03'; end $$;
   create table public.character_master(id bigint,server_id int,character_name text,legion_name text,legion_updated_at timestamptz,legion_source_snapshot_id bigint);
   insert into public.character_master(id,server_id,character_name) values(1,1,'A'),(2,2,'A'),(3,null,'A'),(4,2,'B');
   create function public.kinojo_normalize_character_name(text) returns text language sql immutable as $$select trim($1)$$;
   create function public.kinojo_extract_legion_name(jsonb) returns text language sql as $$select $1->>'name'$$;
   create function private.kj_expand(bigint,jsonb) returns jsonb language sql as $$select $2$$;
   create table public.snap(id bigint,server_id int,character_name text,raw_payload jsonb,status text default 'OK',created_at timestamptz default now(),retained_parser_stats_v504 jsonb);
   create schema cron;
   create schema net;
   create table cron.job(jobid int,active boolean,username text,database text,jobname text,command text);
   create table cron.job_run_details(jobid int,username text,command text,start_time timestamptz,end_time timestamptz,status text);
   create table net._http_response(created timestamptz,status_code int,timed_out boolean,content text);
   create table public.kinojo_server_automation_settings(automation_key text,enabled boolean,running boolean,schedule_kst jsonb);
   create table private.kj_feed(id boolean,enabled boolean,data jsonb);
   create function private.kj_blocked(jsonb,timestamptz) returns boolean language sql as $$select true$$;
   create function public.kinojo_automation_window_v377(text) returns jsonb language sql as $$select '{"manualBlocked":true}'::jsonb$$;
   create table private.kj_attempt(slot text);
   create table private.kj_retry_queue(requested timestamptz);
   create table public.dispatched(kind text);
   ${sql('rollbacks').slice(sql('rollbacks').indexOf('CREATE OR REPLACE'))}
   create trigger gate after insert or update on public.official_lookup_rate_state for each row execute function private.kinojo_queue_summary_rate_trigger_v422();
   create trigger snapshot after insert on public.snap for each row execute function public.kinojo_sync_character_legion_from_snapshot_v296();
  `);
  await db.exec(`
    create function private.kinojo_sm_actor_v412(text) returns jsonb language sql as $$select '{"memberId":1}'::jsonb$$;
    create table private.sanctuary_management_teams_v412(team_id bigint,sanctuary_id bigint,team_mode text,status text,created_at timestamptz,title text,join_policy text);
    create table private.sanctuary_management_schedule_rules_v412(team_id bigint,status text,starts_on date,starts_at time,duration_minutes int,schedule_kind text,weekdays text);
    create table public.sanctuary_master(id bigint,code text,name text);
    create table private.sanctuary_management_forces_v412(force_id bigint,force_no int,team_id bigint,status text);
    create table private.sanctuary_management_slots_v412(force_id bigint,character_id bigint);
    create sequence private.support_calls;
    create function private.kinojo_sm_support_characters_v436(bigint,bigint) returns jsonb language plpgsql as $$
    begin perform nextval('private.support_calls');
    return jsonb_build_object('candidateCount',1,'characters',jsonb_build_array(jsonb_build_object('availableForceIds',jsonb_build_array($1))));end $$;
    insert into public.sanctuary_master values(1,'a','test');
    insert into private.sanctuary_management_teams_v412 select i,1,'PARTICIPATION','ACTIVE',now(),'team','test' from generate_series(1,3) i;
    insert into private.sanctuary_management_schedule_rules_v412 select i,'ACTIVE',current_date,'12:00',60,'WEEKLY','1' from generate_series(1,3) i;
    insert into private.sanctuary_management_forces_v412 values(1,1,1,'OPEN'),(2,1,2,'OPEN'),(3,1,3,'CLOSED');
    insert into private.sanctuary_management_slots_v412 select 1,i from generate_series(1,10) i;
    insert into private.sanctuary_management_slots_v412 values(2,null),(3,null);
  `);
  const notice="select public.kinojo_sanctuary_management_notification_summary_v437('fixture') v";
  const expected=await value(notice);
  assert.equal(expected.recruitmentCount,1);
  assert.equal(await value('select last_value::int v from private.support_calls'),3);
  await apply('migrations');
  assert.deepEqual(await value(notice),expected);
  assert.equal(await value('select last_value::int v from private.support_calls'),4);
  await db.exec(`insert into official_lookup_rate_state values('plaync',null,200,null,0,'source',now());
    update official_lookup_rate_state set next_request_at=next_request_at+interval '700ms';
    update official_lookup_rate_state set paused_until=now()+interval '1 minute',last_http_status=429,consecutive_429=1;`);
  const status="select private.kinojo_admin_server_queue_status_cached_v422(1,4,'run')->'playncRateGate' as v";
  assert.equal((await value(status)).rateLimited,true);
  assert.equal(await value("select phases as v from updater_session_progress_current").then(x=>x[0]),1);
  await db.exec("update updater_session_progress_current set plaync_rate_gate='{}'");
  assert.equal((await value(status)).lastHttpStatus,429);
  await db.exec("update updater_session_progress_current set active=false");
  assert.deepEqual(await value(status),{});
  await db.exec("delete from updater_session_progress_current; update official_lookup_rate_state set last_http_status=200,paused_until=null");
  assert.equal(await value("select last_http_status v from official_lookup_rate_state"),200);
  await db.exec(`insert into snap values(3,1,' A ','{"name":"one"}',default),(2,null,'A','{"name":"two"}',default),(4,1,'A','{"name":"bad"}','ERROR');`);
  assert.deepEqual(await value("select array_agg(legion_name order by id) v from character_master"),['one','two',null,null]);
  await db.exec(`begin;
   update updater_lock_state set is_locked=false;
   insert into kinojo_server_automation_settings values('character_refresh',true,false,jsonb_build_array(to_char(now() at time zone 'Asia/Seoul'-interval '2 minutes','HH24:MI')));
   insert into cron.job values(1,true,current_user,current_database(),'kinojo-character-refresh-main2-v555',
    $cmd$insert into public.dispatched values('cronCharacter') /* /functions/v1/scheduled-maintenance-control */$cmd$);
   insert into cron.job_run_details select jobid,username,command,now()-interval '2 minutes',now()-interval '119 seconds','succeeded' from cron.job;
   insert into net._http_response values(now()-interval '2 minutes',402,false,'exceed_cached_egress_quota');
   select private.kj_retry_power_gaps();`);
  const sent=()=>value('select count(*)::int v from public.dispatched');
  assert.equal(await sent(),0);
  await db.exec("insert into net._http_response values(now(),200,false,null);select private.kj_retry_power_gaps()");
  assert.equal(await sent(),1);
  await db.exec(`insert into private.kj_attempt select to_char(now() at time zone 'Asia/Seoul'-interval '2 minutes','YYYY-MM-DD HH24:MI');
    select private.kj_retry_power_gaps();delete from private.kj_attempt;
    insert into private.kj_feed values(true,true,'{}');select private.kj_retry_power_gaps();
    delete from private.kj_feed;update net._http_response set status_code=200;select private.kj_retry_power_gaps();commit;`);
  assert.equal(await sent(),1);
  await apply('rollbacks');
  await db.exec('update updater_lock_state set is_locked=true');
  await assert.rejects(db.exec("update official_lookup_rate_state set last_http_status=429"),/busy/);
  console.log('Rate state, contention, live status, historical view, snapshot, dispatch guards and rollback passed');
 }finally{await db.close()}
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1});
