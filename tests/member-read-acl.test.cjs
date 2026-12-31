'use strict';
// Isolated PostgreSQL fixture. No remote configuration, snapshots or production rows.
const {PGlite}=require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(require('node:path').resolve(__dirname,'..',f),'utf8');
const sql=read('supabase/migrations/20261230060322_member_read_boundary.sql');
const names=Array.from(sql.split('];')[0].matchAll(/'(kinojo_\w+)'/g),m=>m[1]);
const fields=read('supabase/functions/kinojo-member-read/handler.ts').split('const origins')[0];
const routes=Array.from(fields.matchAll(/^\s*(kinojo_\w+):/gm),m=>m[1]);
assert(routes.length>=23 && names.length>=46);
const client=read('core/kinojo-supabase-rpc.js');
for(const op of routes) assert(names.includes(op)&&client.includes("'"+op+"'"),op);
const publicNames=['kinojo_web_session_validate_v320','kinojo_bgm_hearts_v3','kinojo_bgm_library_v1','kj_aion_feed','kinojo_public_visit_summary_266','kinojo_web_get_notices'];
(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema storage;
   create table storage.buckets(id text primary key,public boolean);
   insert into storage.buckets values ('kinojo-member-profile',true),('kinojo-home-bgm',true);
   create table storage.objects(bucket_id text);alter table storage.objects enable row level security;
   create policy fixture_read on storage.objects for select to anon,authenticated using(true);
   grant usage on schema storage to anon,authenticated,service_role;
   grant select on storage.objects to anon,authenticated,service_role;
   insert into storage.objects select id from storage.buckets;
   create table character_master(id bigint,character_name text,main_character_name text,class_name text,
     server_id integer,server_name text,main_character_id bigint,is_main boolean,status text,is_active boolean,visibility_excluded boolean);
   create table server_master(server_name text,server_id integer);
   create function kinojo_normalize_character_name(text) returns text language sql as 'select lower($1)';
   insert into character_master values(1,'Main','Main','test',1,'Test',1,true,'OK',true,false),(2,'Alt','Main','test',1,'Test',1,false,'OK',true,false);
   ${[...names,...publicNames].map(n=>'create function '+n+'() returns int language sql as $$ select 1 $$;').join('\n')}
   create function kinojo_web_get_legion_ranking(integer) returns int language sql as $$ select 1 $$;
   grant execute on all functions in schema public to anon,authenticated;
   revoke execute on function kinojo_web_session_validate_v320(),kinojo_bgm_hearts_v3() from public,anon,authenticated;`);
  const grants=async()=> (await db.query(`select proname,has_function_privilege('anon',oid,'execute') a,
    has_function_privilege('authenticated',oid,'execute') u,has_function_privilege('service_role',oid,'execute') s
    from pg_proc where pronamespace='public'::regnamespace order by 1`)).rows;
  const before=await grants();
  for(let i=0;i<2;i++)await db.exec('begin;'+sql+'commit;');
  const after=await grants();
  assert.deepEqual(after.filter(r=>publicNames.includes(r.proname)),before.filter(r=>publicNames.includes(r.proname)));
  const sealed=after.filter(r=>names.includes(r.proname));
  assert.equal(sealed.length,names.length+1);
  assert(sealed.every(r=>!r.a&&!r.u&&r.s));
  for(const role of ['anon','authenticated','service_role']){
   await db.exec('set role '+role);
   const rows=(await db.query('select bucket_id from storage.objects')).rows;
   assert.equal(rows.length,role==='service_role'?2:1);
   assert(rows.some(r=>r.bucket_id==='kinojo-home-bgm'));
   const alt=(await db.query("select kinojo_web_lookup_main_character_v544('Alt',1) as data")).rows[0].data;
   assert(!alt.ok&&!alt.character);
   assert((await db.query("select kinojo_web_lookup_main_character_v544('Main',1) as data")).rows[0].data.ok);
   await db.exec('reset role');
  }
  assert.deepEqual((await db.query('select id from storage.buckets where public')).rows,[{id:'kinojo-home-bgm'}]);
  console.log('PASS: simulated PostgreSQL',sealed.length,'signatures,',routes.length,'Edge routes, signup, scoped storage, unrelated grants unchanged');
 } finally {await db.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
