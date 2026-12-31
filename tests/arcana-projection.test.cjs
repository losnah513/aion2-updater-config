// node --experimental-strip-types --test tests/arcana-projection.test.cjs
const fs = require('node:fs'), test = require('node:test'), assert = require('node:assert/strict');
const source = fs.readFileSync('supabase/functions/character-detail-refresh/index.ts','utf8').split('Deno.serve(')[0];
const lib = new Function('Deno', require('node:module').stripTypeScriptTypes(source) +
  ';return {composition,matchesComposition,projectedSnapshot,SKILL_SLOTS,SKILL_BOARDS,arcanaSkillSources,profilePayload}')({env:{get:()=>''}});
const master = {char_key:'123',character_name:'테스트',server_id:2002,class_name:'마도성',detail_url:'https://example.org/characters/2002/test'};
const profile = {charKey:'123',characterName:'테스트',serverId:2002,className:'마도성'};
const job = {profile,character_id:'test',completed_at:new Date().toISOString(),
  skills:[{name:'불꽃 화살',category:'Active',skillLevel:16}],
  items:[...lib.SKILL_SLOTS].map(slot=>({slotPosName:slot,skillData:{slot_pos_name:slot,category:slot.startsWith('Arcana')?'arcana':'armor',
    options:slot==='Arcana1'?[{name:'불꽃 화살',level:2}]:[],stats:[]}})),
  boards:[...lib.SKILL_BOARDS].map(name=>({name,effects:[{desc:'불꽃 화살 +1'}]}))};
test('equipped jewelry uses the matching slot icon, including separate earrings',async()=>{
  const slots=['Earring1','Earring2','Necklace','Helmet'];
  const equipment_targets=slots.map(slotPosName=>({slotPosName,icon:'https://assets.playnccdn.com/'+slotPosName+'.png',
    skillData:{slot_pos_name:slotPosName,options:[],stats:[]}}));
  const data=await lib.arcanaSkillSources({status:'completed',arcana_only:true,equipment_targets,base_info_payload:{skillBoards:job.boards}});
  assert.deepEqual(data.parts.map(p=>p.icon),[...equipment_targets.slice(0,3).map(t=>t.icon),undefined]);
});
test('same-job projection preserves sources, strips identifiers and ignores older scans',async()=>{
  const data=await lib.projectedSnapshot(master,{job,levels:[],at:'2020-01-01'});
  const ref=await lib.arcanaSkillSources({status:'completed',arcana_only:true,equipment_targets:job.items,base_info_payload:{skillBoards:job.boards}});
  assert.deepEqual(data.skillSources,ref);
  assert.equal(data.skills[0].level,16);
  assert.equal(data.profile.charKey,undefined);
  assert.equal(data.detailRefresh.jobId,undefined);
});
test('reject partial, duplicate, expired, mismatched or superseded data',async()=>{
  for (const patch of [{items:job.items.slice(1)},{boards:job.boards.slice(1)},{items:job.items.map(()=>job.items[0])},
    {character_id:'other'},{origin:'2020-01-01'}])
    assert.equal(await lib.projectedSnapshot(master,{job:{...job,...patch}}),null);
  assert.equal(await lib.projectedSnapshot(master,{job,at:'2099-01-01',levels:[{category:'active',name:'불꽃 화살',level:17}]}),null);
});
test('installed web app uses the web importer and guards the local solver',()=>{
  // The service worker installs character-panel last, replacing the baseline importer.
  const pack={...JSON.parse(fs.readFileSync('app/pack0.json')),...JSON.parse(fs.readFileSync('app/character-panel.json'))};
  const script=path=>Buffer.from(fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n'));
  const importer=Buffer.from(pack['/arcana/js/characterImport.js'][1],'base64');
  assert.deepEqual(importer,script('arcana/js/characterImport.js'));
  const app=Buffer.from(pack['/arcana/js/app.js'][1],'base64').toString();
  assert.match(app,/importedCharacter\?\.verification/);
  assert.match(app,/gearPlan\.generate\(ArcanaApp\.runLocal\)/);
  assert.deepEqual(Buffer.from(pack['/arcana/js/snapshotCache.js'][1],'base64'),script('arcana/js/snapshotCache.js'));
});
test('same setup tolerates time, power and ordering but not equipment, board or skill changes',()=>{
  const info={profile:{combatPower:100},daevanion:{boardList:job.boards.map(({name},i)=>({name,id:i+1,openNodeCount:12}))}};
  const gear={equipment:{equipmentList:job.items.map(({slotPosName},i)=>({slotPosName,id:i+1,slotPos:i+1,name:slotPosName}))},
    skill:{skillList:['Active','Passive'].map((category,i)=>({id:i+1,category,name:category,skillLevel:16}))}};
  const saved=lib.composition(info,gear);
  assert.ok(saved);
  info.profile.combatPower++;
  gear.equipment.equipmentList.reverse();
  assert.ok(lib.matchesComposition(saved,info,gear));
  for(const mutate of [
    x=>x.equipment.equipmentList.pop(),
    x=>x.equipment.equipmentList[1].id++,
    x=>x.equipment.equipmentList[0].enchantLevel=3,
    x=>x.skill.skillList[0].skillLevel++,
    x=>x.skill.skillList.pop()
  ]){
    const copy=structuredClone(gear);mutate(copy);
    assert.equal(lib.matchesComposition(saved,info,copy),false);
  }
  info.daevanion.boardList[0].openNodeCount++;
  assert.equal(lib.matchesComposition(saved,info,gear),false);
});

test('web reopens an old setup for editing, keeps option verification separate and rejects a changed slot', async()=>{
  const api=new Function('Deno',require('node:module').stripTypeScriptTypes(source)+`
    return async (job,master,current,scan)=>{
      previousArcana=async()=>job;
      rpc=async(name,args)=>name==='kinojo_extract_aion_pvp_dom'
        ?{gearType:args.p_html.includes('PVP 피해 증폭')?'PVP':'PVE',gearParseStatus:'CONFIRMED'}:null;
      dbRows=async()=>scan?[current]:[];
      const paths=[];
      officialJson=async(url)=>{paths.push(url);return url.includes('/character/info')?current.info:current.equipment};
      return [await webSkills(master),paths.length];
    }`)({env:{get:()=>''}});
  const info={profile:{...profile,combatPower:100},skillBoards:job.boards,
    daevanion:{boardList:job.boards.map(({name},i)=>({name,id:i+1,openNodeCount:12}))}};
  const equipment={equipment:{equipmentList:job.items.map(({slotPosName},i)=>({slotPosName,id:i+1,slotPos:i+1,name:slotPosName}))},
    skill:{skillList:['Active','Passive'].map((category,i)=>({id:i+1,category,name:category,skillLevel:16}))}};
  const before={id:'prior',completed_at:'2026-01-01T00:00:00Z',status:'completed',arcana_only:true,
    base_info_payload:info,base_equipment_payload:equipment,equipment_targets:job.items};
  const m={...master,latest_snapshot_uid:'current'};
  const current=structuredClone({info,equipment});
  const [same,count]=await api(before,m,current,false);
  assert.equal(count,2);
  assert.equal(same.stored.detailRefresh.refreshedAt,before.completed_at);
  assert.equal(same.stored.arcanaGear,'PVE');
  current.info.title={titleList:[{equipStatList:[{desc:'PVP 피해 증폭'}]}]};
  const [updated,checks]=await api(before,m,current,false);
  assert.equal(updated.stored.arcanaGear,'PVP');
  assert.equal(checks,2);
  current.info.profile.combatPower++;
  for(const scan of [true,false]){
    const [value,n]=await api(before,m,current,scan);
    assert.equal(n,scan?0:2);
    assert.ok(value.matching);
    assert.equal(value.stored,undefined);
  }
  current.equipment.equipment.equipmentList[1].id++;
  assert.deepEqual((await api(before,m,current,true))[0],{});
});
