// Node 22.13+ — no network or production credentials.
const assert=require('node:assert/strict');
const src=require('node:module').stripTypeScriptTypes(require('node:fs').readFileSync(
  require('node:path').join(__dirname,'../supabase/functions/character-detail-refresh/index.ts'),'utf8'));
const master={id:1,detail_url:'https://example.org/characters/2002/id',server_id:2002,char_key:'123',class_name:'검성',character_name:'검증'};
const equipment={skill:{skillList:[{category:'Active',name:'검증',skillLevel:16}]},
  equipment:{equipmentList:['MainHand','Ring1'].map((slotPosName,i)=>({slotPosName,slotPos:i+1,id:i+1,name:slotPosName,subSkills:[],subStats:[]}))}};
const info={profile:{combatPower:120000,serverId:2002,charKey:'123',className:'검성',characterName:'검증'},
  daevanion:{boardList:['네자칸','지켈','바이젤','트리니엘'].map((name,i)=>({name,id:i+1}))}};
info.skillBoards=info.daevanion.boardList.map(b=>({...b,effects:[]}));
let job,failures=[],writes=[],regular=[];
const fakeFetch=async (url,opts)=>{
  const request=new URL(url);
  if(request.pathname==='/api/character/info')return Response.json(info);
  if(request.pathname.endsWith('/arcana_power_read')||request.pathname.endsWith('/arcana_skill_read_v1'))return Response.json(null);
  if(request.pathname.includes('/rpc/kinojo_character_detail_rate_'))return Response.json({ok:true,allowed:true});
  if(request.pathname.includes('/rpc/')){
    writes.push(JSON.parse(opts.body).p_payload);
    const code=failures.shift();
    return new Response(JSON.stringify(code?{code}:{ok:true,job:{}}),{status:code?500:200});
  }
  if(request.pathname==='/rest/v1/kj_snapshot_read'){
    assert.deepEqual(Object.fromEntries(request.searchParams),{
      select:'profile:raw_payload->officialRaw->info->profile',snapshot_uid:'eq.u',server_id:'eq.2002',
      created_at:'gt.'+job.completed_at,limit:'1'
    });
    return Response.json(regular);
  }
  assert.equal(request.pathname,'/rest/v1/character_detail_refresh_jobs');
  return Response.json([job]);
};
const api=new Function('Deno','fetch','setTimeout',src+';return {equipmentItems,previousArcana,storedSkills,seedSlots,failJob,completeJob,ahead}')(
  {serve(){},env:{get:()=> 'https://test.invalid'}},fakeFetch,(cb,ms)=>ms<4000?queueMicrotask(cb):undefined);
(async()=>{
  const items=api.equipmentItems(equipment);
  job={id:'test',arcana_only:true,status:'completed',character_id:'id',completed_at:new Date().toISOString(),
    equipment_targets:items.map(t=>({...t,skillData:{slot_pos_name:t.slotPosName,options:[],stats:[]}})),
    base_info_payload:info,base_equipment_payload:equipment};
  assert.equal((await api.storedSkills(master)).skillSources.parts.length,2);
  assert.equal(await api.storedSkills({...master,char_key:'124'}),null);
  const withLatest={...master,latest_snapshot_uid:'u'};
  regular=[{profile:info.profile}];
  assert.equal((await api.storedSkills(withLatest)).skillSources.parts.length,2);
  const next=structuredClone(equipment);
  next.equipment.equipmentList[1].id=12;
  regular=[{profile:{...info.profile,combatPower:120001}}];
  assert.equal(await api.storedSkills(withLatest),null);
  const unverified=structuredClone(next);
  delete unverified.equipment.equipmentList[0].subStats;
  assert.deepEqual(api.seedSlots(job,info,unverified,api.equipmentItems(unverified)),{});
  const selected=api.equipmentItems(next);
  assert.equal(api.seedSlots(job,info,next,selected).reused,1);
  assert.ok(selected[0].skillData&&!selected[1].skillData);
  next.skill.skillList[0].skillLevel++;
  assert.deepEqual(api.seedSlots(job,info,next,api.equipmentItems(next)),{});
  job.completed_at=new Date(Date.now()-86400001).toISOString();
  assert.equal(await api.previousArcana(master),null);
  assert.equal(await api.storedSkills(withLatest),null);
  assert.ok(await api.storedSkills(master)); // live identity and power still agree
  assert.ok(await api.storedSkills(master,true));
  job.base_info_payload.skillBoards.pop();
  assert.equal(await api.storedSkills(master,true),null);
  failures=['55P03','40P01','40001'];
  await api.completeJob(job);
  assert.equal(writes.length,4);
  assert.ok(writes.every(w=>JSON.stringify(w)===JSON.stringify(writes[0])));
  assert.ok(Date.parse(writes[0].cooldown_until)>Date.now());
  failures=['42501'];
  await assert.rejects(api.completeJob(job));
  assert.equal(writes.length,5);
  await api.failJob(job,new Error('failure'),0);
  assert.ok(Date.parse(writes.at(-1).cooldown_until)<=Date.now());
  await api.completeJob({...job,armor_failed:1});
  assert.ok(Date.parse(writes.at(-1).cooldown_until)<=Date.now());
  assert.equal(await api.ahead({...job,status:'queued',phase:'INIT'}),1);
  assert.equal(await api.ahead({...job,status:'queued',phase:'EQUIPMENT'}),0);
  console.log('Arcana DB reuse, identity, expiry, changes, retry, cooldown and queue passed');
})().catch(e=>{console.error(e);process.exitCode=1});
