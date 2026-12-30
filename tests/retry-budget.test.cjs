'use strict';
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'), assert=require('node:assert/strict');
const name='20261230055500_kinojo_bound_retry_candidates.sql';
const read=(n,dir='migrations')=>fs.readFileSync('supabase/'+dir+'/'+n,'utf8');
(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
    create schema private;
    create table lookup_batches(session_id text,source text,status text,started_at timestamptz);
    create table private.kj_attempt(session_id text,retry_of text);
    create table updater_sessions(session_id text,status text,raw_payload jsonb);
    create table private.kj_retry_queue(prior text,requested timestamptz,request_id uuid default gen_random_uuid());
    create table lookup_session_targets(session_id text,server_id int,character_name text,payload_id int,created_at timestamptz,target_status text);
    create table extension_character_payloads(id int,session_id text,master_sync_status text);
    create table character_master(id bigint,server_id int,character_name text,is_active boolean,lookup_excluded boolean);
    create table kinojo_server_automation_settings(automation_key text,enabled bool,running bool);
    insert into kinojo_server_automation_settings values('character_refresh',true,false);
    create table updater_lock_state(is_locked bool);
    create table private.kj_feed(id bool,enabled bool,data jsonb);
    create function private.kj_blocked(jsonb,timestamptz) returns boolean language sql as 'select false';
    create function public.kinojo_automation_window_v377(text) returns jsonb language sql as $$select '{"manualBlocked":false}'::jsonb$$;
    create function private.kj_dispatch(text,uuid) returns void language plpgsql as $$begin return; end$$;
    create function private.kinojo_character_lookup_policy(bigint) returns jsonb language sql stable as $$select jsonb_build_object('eligible',$1<>2)$$;
    create function public.kinojo_lookup_admin_exclusion_reason(int,text) returns text language sql stable as $$select case when $1=3 then 'excluded' end$$;
    insert into lookup_batches values('s','server_automation','completed',now()-interval '1 hour');
    insert into private.kj_attempt values('s',null);
    insert into updater_sessions values('s','completed','{}');
    insert into lookup_session_targets values('s',1,'a',1,now(),'lookup_done');
    insert into character_master values(1,1,'a',true,false);
  `);
  for(const n of ['20261223142311_kj_retry_includes_uncommitted_power.sql','20261223143519_kj_retry_terminal_power_gaps.sql'])
   await db.exec(read(n).split('revoke all')[0]);
  const cases=[
   ['',true],["update lookup_session_targets set target_status='missing'",true],
   ["update lookup_session_targets set target_status='final_failed'",true],
   ["update lookup_session_targets set target_status='claimed'",true],
   ["update lookup_session_targets set target_status='queued'",true],
   ["update lookup_session_targets set target_status='skipped'",false],
   ["insert into extension_character_payloads values(1,'s','synced')",false],
   ["insert into extension_character_payloads values(1,'s','pending')",true],
   ["insert into lookup_session_targets values('new',1,'a',2,now()+interval '1 hour','lookup_done');insert into extension_character_payloads values(2,'new','synced')",false],
   ["update lookup_batches set started_at=now()-interval '12 hours'",false],
   ["update lookup_batches set status='expired';update updater_sessions set status='failed'",true],
   ["update updater_sessions set raw_payload='{\"adminControlState\":\"paused\"}'",false],
   ["update updater_sessions set raw_payload='{\"adminControlState\":\"cancelled\"}'",false],
   ["update character_master set id=2",false],
   ["update character_master set server_id=3; update lookup_session_targets set server_id=3",false],
   ["update character_master set is_active=false",false],
   ["update character_master set lookup_excluded=true",false],
   ["insert into private.kj_attempt values('other','s')",false],
   ["insert into private.kj_retry_queue(prior) values('s'),('s')",false],
   ["insert into updater_lock_state values(true)",false],
   ["update kinojo_server_automation_settings set running=true",false]
  ];
  for(const phase of ['baseline','migrations','rollbacks']){
   if(phase!=='baseline')await db.exec('begin;'+read(name,phase)+'commit;');
   for(const [setup,expected] of cases){
    await db.exec('begin;'+setup+';select private.kj_retry_power_gaps()');
    assert.equal((await db.query("select count(*)::int n from private.kj_retry_queue where request_id is not null and prior='s'")).rows[0].n,
      (setup.includes('queue(prior)')?2:0)+Number(expected),phase+' '+setup);
    await db.exec('rollback');
   }
  }
  console.log('PASS: '+cases.length+' retry scenarios before, after and after rollback');
 }finally{await db.close()}
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1});
