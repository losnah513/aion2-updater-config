'use strict';
// No network. Real browser RPC adapter, auth/read handlers and checked-in migrations.
// v320 is not in the repository. Its three responses are an in-memory contract double only.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
const migration=name=>read('supabase/migrations/'+name+'.sql');
const ts=file=>stripTypeScriptTypes(read('supabase/functions/'+file+'.ts').replace(/^import .*;$/gm,'')).replaceAll('export async','async');
const url='https://local.invalid',origin='https://kinojo.info';
const req=body=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
const profile={id:1,level:1,role:'MEMBER',mainCharacter:'Local'};
const summary='kinojo_web_character_summary_v548',ranking='kinojo_web_get_hof_family_rankings_v541';
(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema private;create schema storage;
   create table storage.buckets(id text primary key,public boolean);
   create table storage.objects(bucket_id text);
   create table public.server_master(server_id integer,server_name text);
   create table public.character_master(id bigint,character_name text,main_character_name text,
    server_id integer,server_name text,class_name text,profile_image_url text,detail_url text,
    latest_pve_combat_power bigint,latest_pve_item_level int,latest_pvp_combat_power bigint,latest_pvp_item_level int,
    is_active boolean,visibility_excluded boolean,status text,is_main boolean,main_character_id bigint);
   create function public.kinojo_normalize_character_name(text) returns text language sql as 'select lower($1)';
   insert into public.character_master(id,character_name,main_character_name,server_id,server_name,is_main,main_character_id,latest_pve_combat_power)
     values(1,'Local','Local',1,'Test',true,1,100),(2,'Alt','Local',1,'Test',false,1,20);
   create view public.v_kinojo_ranking_character_scope_v296 as select id as character_id,character_name,server_id,
    main_character_id as ranking_owner_character_id,is_main,true as is_default_ranking_legion,latest_pve_combat_power from character_master;
   create function public.kinojo_hof_display_item_v343(jsonb) returns jsonb language sql as 'select jsonb_build_object(''name'',$1->>''character_name'')';`);
  await db.exec(migration('20261031042342_auth_login_attempt_budget'));
  await db.exec(migration('20261031042936_public_character_summary_rpc'));
  // Only the family projection. The personal projection needs legacy snapshots.
  const family=migration('20261030105542_hof_family_rankings_on_demand');
  const stop=family.indexOf('CREATE OR REPLACE FUNCTION public.kinojo_web_get_my_hof_ranking_v329');
  assert(stop>0);
  await db.exec(family.slice(0,stop)+'commit;');
  await db.exec('begin;'+migration('20261230060322_member_read_boundary')+'commit;');
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   for(const query of ["select "+summary+"('Local',1)","select "+ranking+"()"])
    await assert.rejects(db.query(query),e=>e.code==='42501');
   await db.exec('reset role');
  }
  // Exercise the shipped app's sign-up adapter. Do not submit a code request.
  const board=read('app/board/index.html');
  const parser=board.slice(board.indexOf('function stripServerSuffixFromCharacterName'),board.indexOf('function normalizeMemberCode'));
  const signup=board.slice(board.indexOf('async function findMemberByMainCharacter'),board.indexOf('async function adminAccount'));
  await db.exec('set role anon');
  let checks=0;
  const lookup=vm.runInNewContext(parser+'\n'+signup+'\npublicCodeRequest',{
   AION2_SERVER_MASTER:[{serverId:'1',serverName:'Test'}],
   rpc:async(fn,p)=>{
    if(fn==='kinojo_member_main_character_exists_264'){
     checks++;assert.equal(p.p_main_character_name,'Local');
     return {exists:false};
    }
    assert.equal(fn,'kinojo_web_lookup_main_character_v544');
    return (await db.query('select public.kinojo_web_lookup_main_character_v544($1,$2) as result',[p.p_name,p.p_server_id])).rows[0].result;
   }
  });
  const alt=await lookup('lookupCharacter',{characterName:'Alt[Test]'});
  assert(!alt.ok && !alt.character && !JSON.stringify(alt).includes('Local') && checks===0);
  const main=await lookup('lookupCharacter',{characterName:'Local[Test]'});
  assert(main.ok && main.character.mainCharacter==='Local' && checks===1);
  await db.exec('reset role;set role service_role');
  const key=crypto.randomUUID(), input=crypto.randomUUID();
  let active='',session=null,auth,reads=0;
  const adapter=async(endpoint,init)=>{
   assert.equal(new URL(endpoint).origin,url);
   assert(init.headers.apikey===key && init.headers.authorization==='Bearer '+key);
   const fn=endpoint.split('/').pop(),p=JSON.parse(init.body);
   const valid=!!active && p.p_session_token===active;
   if(fn==='kinojo_web_session_issue_v320'){
    if(p.p_pass_key!==input)return Response.json({ok:false});
    active='kws_'+crypto.randomUUID()+crypto.randomUUID();
    return Response.json({ok:true,profile,session:{token:active}});
   }
   if(fn==='kinojo_web_session_validate_v320'){
    assert.equal(typeof p.p_touch,'boolean');
    return Response.json(valid?{ok:true,profile,session:{}}:{ok:false});
   }
   if(fn==='kinojo_web_session_revoke_v320'){
    if(valid)active='';
    return Response.json({ok:valid,revoked:valid});
   }
   assert([summary,ranking,'kinojo_auth_login_admit_v546'].includes(fn));
   if(fn!== 'kinojo_auth_login_admit_v546')reads++;
   const names=Object.keys(p);assert(names.every(n=>/^p_[a-z_]+$/.test(n)));
   const args=names.map((n,i)=>n+'=> $'+(i+1)).join(',');
   const result=await db.query('select public.'+fn+'('+args+') as body',Object.values(p));
   return Response.json(result.rows[0].body);
  };
  const sandbox={TextEncoder,TextDecoder,Request,Response,Headers,URL,AbortController,AbortSignal,setTimeout,clearTimeout,crypto,
    fetch:adapter,Deno:{env:{get:n=>n==='SUPABASE_URL'?url:key},serve:fn=>{auth=fn;}}};
  vm.runInNewContext(ts('_shared/http-budget')+'\n'+ts('kinojo-member-auth/index'),{...sandbox});
  const handle=vm.runInNewContext(ts('_shared/member-images')+'\n'+ts('kinojo-member-read/handler')+'\nhandle',{...sandbox});
  const window={KinojoAuthSessionCore:{getSession:()=>session},KinojoAuth:{clearSession:()=>{session=null;}},
    KinojoSupabaseClientCore:{ensureConfig:async()=>({url}),headers:()=>({}),
     fetchText:async(path,init)=>{
      assert.equal(path,url+'/functions/v1/kinojo-member-read');
      const res=await handle(req(JSON.parse(init.body)));
      return {res,text:await res.text()};
     }}};
  vm.runInNewContext(read('core/kinojo-supabase-rpc.js'),{window,setTimeout});
  const {rpc}=window.KinojoSupabaseRpcCore;
  await assert.rejects(rpc(ranking,{}),e=>e.status===401);
  const login=await (await auth(req({action:'login',passKey:input}))).json();
  assert(login.ok && login.session.token===active && login.profile.id===1);
  session=login.session;
  for(const action of ['validate','touch'])assert((await (await auth(req({action,sessionToken:session.token}))).json()).ok);
  assert.equal((await rpc(summary,{p_name:'Local',p_server_id:1})).character_name,'Local');
  assert.equal(await rpc(summary,{p_name:'Local',p_server_id:2}),null);
  const rows=await rpc(ranking,{p_metric:'power',p_page:1,p_include_all_legions:false});
  assert(rows.ok && rows.items[0].familyPower===120 && rows.items[0].altCount===1);
  assert((await (await auth(req({action:'logout',sessionToken:session.token}))).json()).revoked);
  await assert.rejects(rpc(summary,{p_name:'Local',p_server_id:1}),e=>e.status===401);
  assert(!session && reads===3);
  console.log('PASS offline: v320 contract double, real auth and member handlers, SQL546/548/541, role denial and revoked session');
 }finally{await db.close();}
})().catch(err=>{console.error(err.name,err.code,err.stack?.split('\n').find(s=>s.includes('member-session-local.test.cjs')));process.exitCode=1;});
