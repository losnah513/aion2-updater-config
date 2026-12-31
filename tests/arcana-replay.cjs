/* Offline only. Node 24. Virtual clock with 700 ms start spacing and 100 ms response. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const src=stripTypeScriptTypes(fs.readFileSync('supabase/functions/character-detail-refresh/index.ts','utf8'));
const ctx=vm.createContext({Deno:{env:{get:()=>''},serve(){}},URL,console,performance,crypto,setTimeout,clearTimeout});
vm.runInContext(src+`
globalThis.slots=[...SKILL_SLOTS];globalThis.boards=[...SKILL_BOARDS];
`,ctx);
const master={id:1,server_id:1,character_name:'테스트',class_name:'마도성',char_key:'123',detail_url:'https://aion2.plaync.com/ko-kr/characters/1/abc'};
const info={profile:{serverId:1,characterName:'테스트',className:'마도성',charKey:'123',combatPower:100000},daevanion:{boardList:ctx.boards.map((name,i)=>({id:i+1,name}))}};
const equipment={equipment:{equipmentList:ctx.slots.map((slotPosName,i)=>({slotPosName,id:i+1,slotPos:i+1,name:'장비'+i}))},skill:{skillList:['Active','Passive'].map((category,i)=>({category,id:i+1,name:'스킬'+i,skillLevel:16}))}};
const stored={profile:info.profile,composition:ctx.composition(info,equipment),skills:equipment.skill.skillList,skillSources:{parts:ctx.slots.map(slot=>({slot,ringStats:[]})),boardCount:4},detailRefresh:{}};
let t,next,calls,events,task,save,fail,claimed;
function reset(){t=next=0;calls=[];events=[];task=null;save=null;fail='';claimed=false}
const copy=x=>JSON.parse(JSON.stringify(x));
const rpc=async(n,p)=>{
 if(n==='kinojo_extract_aion_pvp_dom')return {gearType:'PVP',gearParseStatus:'CONFIRMED'};
 if(n==='arcana_power_read')return {snapshot:{...stored,profile:{...info.profile,combatPower:90000}},id:'old',at:new Date().toISOString()};
 if(n==='arcana_guest_begin'){if(!p.p_start)return {ok:claimed,state:'running',serverId:1};const start=!claimed;claimed=true;return {claimed:start,ok:true,state:'running',id:'new',serverId:1}}
 if(n==='arcana_guest_progress')events.push({t,...copy(p)});
 if(n==='arcana_power_save')save=p.p_snapshot;
 return {ok:true}
};
const officialJson=async(url,id,source,count)=>{
 t=Math.max(t,next);next=t+700;count.calls++;const u=new URL(url),path=u.pathname;
 calls.push([t,path,u.searchParams.get("slotPos")]);t+=100;
 if(fail&&path.endsWith(fail))throw Error('offline');
 if(path.includes('search'))return [{name:'테스트',serverId:1,characterId:'abc'}];
 if(path.endsWith('/info'))return copy(info);
 if(path.endsWith('/equipment'))return copy(equipment);
 if(path.endsWith('/item'))return {subSkills:Array.from({length:5},(_,i)=>({name:'스킬'+i,level:1})),subStats:[{name:'비행력',value:202}]};
 if(path.endsWith('/detail'))return {openSkillEffectList:[{desc:'보드'}]};
 throw Error(path)
};
Object.assign(ctx,{rpc,officialJson,previousArcana:async()=>null,publicMaster:async()=>master,background:p=>task=p});
const request={name:'테스트',server:'지켈',start:true,webComposition:1,preferStored:true};
(async()=>{
reset();await ctx.guestSkills(request);await task;
console.log('changed guest',calls.length,t,events.at(-1)?.p_state,events.find(x=>x.p_state==='running'&&x.p_snapshot)?.t);
assert.equal(events.at(-1).p_state,'completed');
assert.equal(save.skillSources.parts.length,20);
assert.equal(events.at(-1).p_snapshot.arcanaGear,'PVP');
assert.equal(save.arcanaGear,'PVP');
assert.equal(save.skillSources.parts.find(x=>x.slot==='Ring1').ringStats[0].value,202);
const expected=copy(save.skillSources);
assert.equal(calls.length,27);
assert.equal(events.find(x=>x.p_snapshot?.basic).t,1500);
assert.equal(events.find(x=>x.p_snapshot?.basic).p_snapshot.skillSources,undefined);
for(const n of [1,5,10]){
 reset();
 await Promise.all(Array.from({length:n},()=>ctx.guestSkills(request)));await task;
 assert.equal(calls.length,27);
 assert.deepEqual(copy(save.skillSources),expected);
 console.log('overlapping guests',n,'requests',calls.length);
}
reset();await ctx.guestSkills({...request,preferStored:false});await task;
assert.equal(calls.length,27);assert(calls[0][1].includes('search'));
assert.deepEqual(copy(save.skillSources),expected);
reset();fail='/info';await assert.rejects(ctx.webSkills(master));fail='';
const verified=await ctx.webSkills(master);
assert(verified.base);assert(!verified.stored);
assert(!ctx.usableBase(verified.base,master,2,'abc'));
assert(!ctx.usableBase(verified.base,master,1,'xyz'));
assert(!ctx.usableBase({...verified.base,at:Date.now()-16000},master,1,'abc'));
assert.throws(()=>ctx.usableBase(verified.base,{...master,char_key:'567'},1,'abc'));
assert.throws(()=>ctx.usableBase(verified.base,{...master,character_name:'개명'},1,'abc'));
for(const suffix of ['/item','/detail']){
 reset();fail=suffix;await ctx.guestSkills(request);await task;
 assert.equal(save,null);assert.equal(events.at(-1).p_state,'failed');assert.equal(events.at(-1).p_snapshot,null);
}
reset();claimed=true;assert.equal((await ctx.guestSkills(request)).state,'running');assert.equal(calls.length,0);
const savedRPC=ctx.rpc;
let dispatched;
ctx.findMaster=async()=>master;
ctx.dispatchRun=(id,delay,incremental,base)=>{dispatched={id,incremental,base}};
ctx.rpc=async(n,p)=>{
 if(n.includes('refresh_status'))return {ok:true,job:{completedJobId:'old',status:'completed'}};
 if(n.includes('start_scoped'))return {ok:true,accepted:true,job:{id:'new',status:'running'}};
 return savedRPC(n,p)
};
ctx.dbRows=async()=>[master];
ctx.patchJob=async(job,patch)=>copy({...job,...patch});
reset();
const response=await ctx.statusAction({clientVersion:'KINOJO_WEB_ARCANA',preferStored:true,webComposition:1,startIfChanged:true,inlineStart:true});
assert(dispatched.base);assert(!response.base);assert(!JSON.stringify(response).includes('charKey'));
const count={calls:0};
let job=await ctx.initializeJob({id:'new',arcana_only:true,character_master_id:1},count,true,dispatched.base);
assert.equal(count.calls,0);
while(job.phase==='EQUIPMENT')job=await ctx.processEquipment(job,count);
while(job.phase==='DAEVANION')job=await ctx.processDaevanion(job,count);
assert.equal(job.status,'completed');
assert.equal(calls.length,26);assert.equal(job.request_count,24);
assert.deepEqual(copy(await ctx.arcanaSkillSources(job)),expected);
assert.deepEqual(calls.slice(2,10).map(x=>ctx.slots[Number(x[2])-1]),['Ring1','Ring2','Arcana1','Arcana2','Arcana3','Arcana4','Arcana5','Arcana6']);
console.log('member with verification',calls.length,t,'ms');
reset();await ctx.initializeJob({id:'new',arcana_only:true,character_master_id:1},count,false,dispatched.base);
assert.equal(calls.length,2);
const held=copy(job);held.status='partial_failed';assert.equal(await ctx.arcanaSkillSources(held),null);
const broken=copy(job);broken.base_info_payload.skillBoards.pop();assert.equal(await ctx.arcanaSkillSources(broken),null);
const changed=copy(job);changed.equipment_targets.find(t=>t.slotPosName==='Ring1').skillData.stats[0].value=400;
assert.notDeepEqual(copy(await ctx.arcanaSkillSources(changed)),expected);
// Exercise the actual limiter and response handling offline, outside the clock stub.
const gate=vm.createContext({Deno:{env:{get:()=>''},serve(){}},URL,console,AbortController,performance,setTimeout,clearTimeout});
vm.runInContext(src,gate);
let sent=0,paused=false,limit;
gate.rpc=async(n,p)=>{
 if(n.includes('rate_limit')){limit=p.p_retry_after_seconds;paused=true}
 return {ok:true,allowed:!paused,waitMs:0}
};
gate.fetch=async()=>{sent++;return new Response('busy',{status:429,headers:{'retry-after':'12'}})};
const pull=()=>gate.officialJson('https://example.invalid','test','test',{calls:0});
await assert.rejects(pull(),e=>e.code==='PLAYNC_HTTP_429');
await assert.rejects(pull(),e=>e.code==='PLAYNC_RATE_PAUSED');
assert.equal(sent,1);assert.equal(limit,12);
paused=false;gate.fetch=async()=>{throw new DOMException('timeout','AbortError')};
await assert.rejects(pull(),e=>e.code==='PLAYNC_TIMEOUT');
console.log('429, Retry-After, pause, abort OK');
console.log('identity, timeout, force, failed item/board, canonical ordering, changed ring OK');
})().catch(e=>{console.error(e);process.exitCode=1});
