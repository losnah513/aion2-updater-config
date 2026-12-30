const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const read=dir=>fs.readFileSync(path.join(__dirname,'..',dir,'20261230030311_kinojo_skip_unchanged_gate.sql'),'utf8');

(async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      create schema private;
      create table public.updater_lock_state(id text,session_id text,is_locked boolean);
      insert into public.updater_lock_state values ('global','run',true);
      create table public.updater_session_progress_current(session_id text primary key,plaync_rate_gate jsonb);
      create table public.official_lookup_rate_state(provider text primary key,paused_until timestamptz,
        last_http_status int,last_retry_after_seconds int,consecutive_429 int,last_source text,next_request_at timestamptz);
      create table refresh_count(n int);
      insert into refresh_count values (0);
      create function private.kinojo_queue_summary_refresh_core_v422(text) returns void language sql as
        $$ update public.refresh_count set n=n+1 $$;
      ${read('rollbacks').slice(read('rollbacks').indexOf('CREATE OR REPLACE'))}
      CREATE TRIGGER trg_official_rate_progress_current_v422 AFTER INSERT OR UPDATE OF paused_until, last_http_status, last_retry_after_seconds, consecutive_429, last_source ON public.official_lookup_rate_state FOR EACH ROW EXECUTE FUNCTION private.kinojo_queue_summary_rate_trigger_v422();
      insert into public.updater_session_progress_current values('run',
        '{"rateLimited":false,"waitMs":0,"pausedUntil":null,"lastHttpStatus":200,"retryAfterSeconds":null,"consecutive429":0,"source":"detail"}');
      insert into public.official_lookup_rate_state values('plaync',null,200,null,0,'detail',now());
    `);
    const count=async n=>assert.equal((await db.query('select n from refresh_count')).rows[0].n,n);
    const reserve="update official_lookup_rate_state set paused_until=null,next_request_at=next_request_at+interval '700 milliseconds',last_source='detail'";
    await count(1);
    await db.exec(reserve);
    await count(2);
    await db.exec('begin;'+read('migrations')+'commit;');
    const initial=(await db.query('select next_request_at from official_lookup_rate_state')).rows[0];
    for(let i=0;i<10;i++){
      await db.exec(reserve);
      await db.exec('update official_lookup_rate_state set last_http_status=200,last_retry_after_seconds=null,consecutive_429=0');
    }
    await count(2);
    const final=(await db.query('select next_request_at from official_lookup_rate_state')).rows[0];
    assert.equal(final.next_request_at-initial.next_request_at,7000);
    await db.exec("update official_lookup_rate_state set last_source='other';"+reserve);
    await count(4);
    await db.exec("update official_lookup_rate_state set paused_until=now()+interval '1 minute',last_http_status=429,consecutive_429=1;update official_lookup_rate_state set last_http_status=429;");
    await count(6);
    await db.exec("update official_lookup_rate_state set paused_until=null,last_http_status=200,consecutive_429=0;update updater_session_progress_current set plaync_rate_gate='{}';"+reserve);
    await count(8);
    await db.exec('delete from updater_session_progress_current;'+reserve);
    await count(9);
    await db.exec('update updater_lock_state set is_locked=false;'+reserve);
    await count(9);
    await db.exec('begin;'+read('rollbacks')+'commit;');
    await db.exec('update updater_lock_state set is_locked=true;'+reserve);
    await count(10);
    console.log('Gate reservations, same-state writes, changes, pause, repair, inactive lock and rollback passed');
  }finally{await db.close()}
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1});
