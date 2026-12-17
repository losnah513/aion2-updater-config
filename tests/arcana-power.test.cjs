// Run with Node 22.13+.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=require('node:module').stripTypeScriptTypes(fs.readFileSync(
  require.resolve('../supabase/functions/character-detail-refresh/index.ts'),'utf8'));
const master={id:42,character_name:'테스트',server_id:2002,char_key:'123',class_name:'검성',
  detail_url:'https://aion2.plaync.com/ko-kr/characters/2002/example'};
const profile={characterName:'테스트',serverId:2002,charKey:'123',className:'검성',combatPower:801001};
const fixture={snapshot:{profile,skills:[{}],detailRefresh:{refreshedAt:"2026-01-01"}},at:'2026-01-01',id:'cached'};
const api=new Function('Deno','fixture','master',source+`
  let power=801001, retries=0, starts=0, probes=0;
  previousArcana=async()=>null;
  findMaster=publicMaster=async()=>master;
  officialJson=async()=>{probes++;return {profile:{...fixture.snapshot.profile,combatPower:power}}};
  dispatchRun=()=>{starts++};
  rpc=async name=>{
    if(name==='arcana_power_read')return fixture;
    if(name==='arcana_guest_begin')return {ok:true,id:'old',state:'completed'};
    if(name==='arcana_guest_retry'){retries++;return {ok:true,state:'running'}}
    if(name==='kinojo_character_detail_refresh_status_v302')return {ok:true,job:{
      completedJobId:'old',status:'completed',cooldownUntil:new Date(Date.now()+60000).toISOString()}};
    if(name==='arcana_refresh_changed')return {ok:true,job:{id:'new',status:'queued'},accepted:true};
    if(name==='kinojo_character_detail_refresh_claim_v302')throw Error('unexpected claim');
    throw Error(name);
  };
  getJob=async()=>{throw Error('no queue')};
  return {guestSkills,statusAction,exactPower,set:n=>power=n,counts:()=>[probes,retries,starts]};
`)({env:{get:()=>''},serve:()=>{}},fixture,master);
(async()=>{
  const guest={name:'테스트',server:'지켈',preferStored:true,start:true,hasLocal:true};
  const member={clientVersion:'KINOJO_WEB_ARCANA',preferStored:true,startIfChanged:true};
  assert.equal((await api.guestSkills(guest)).stored,true);
  assert.equal((await api.statusAction(member)).stored,fixture.snapshot);
  for(const value of [801000,801002,null,'801K',0]){
    api.set(value);
    assert.equal((await api.guestSkills(guest)).state,'running');
    assert.equal((await api.statusAction(member)).job.id,'new');
  }
  assert.deepEqual(api.counts(),[12,5,5]);
  console.log('Arcana power equality, +/-1, invalid data, guest cache and member cooldown passed');
})().catch(e=>{console.error(e);process.exitCode=1});
