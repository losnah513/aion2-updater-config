// node --experimental-strip-types --test tests/arcana-projection.test.cjs
const fs = require('node:fs'), test = require('node:test'), assert = require('node:assert/strict');
const source = fs.readFileSync('supabase/functions/character-detail-refresh/index.ts','utf8').split('Deno.serve(')[0];
const lib = new Function('Deno', require('node:module').stripTypeScriptTypes(source) +
  ';return {projectedSnapshot,SKILL_SLOTS,SKILL_BOARDS,arcanaSkillSources,profilePayload}')({env:{get:()=>''}});
const master = {char_key:'123',character_name:'테스트',server_id:2002,class_name:'마도성',detail_url:'https://example.org/characters/2002/test'};
const profile = {charKey:'123',characterName:'테스트',serverId:2002,className:'마도성'};
const job = {profile,character_id:'test',completed_at:new Date().toISOString(),
  skills:[{name:'불꽃 화살',category:'Active',skillLevel:16}],
  items:[...lib.SKILL_SLOTS].map(slot=>({slotPosName:slot,skillData:{slot_pos_name:slot,category:slot.startsWith('Arcana')?'arcana':'armor',
    options:slot==='Arcana1'?[{name:'불꽃 화살',level:2}]:[],stats:[]}})),
  boards:[...lib.SKILL_BOARDS].map(name=>({name,effects:[{desc:'불꽃 화살 +1'}]}))};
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
test('app and web use the same importer and IndexedDB cache',()=>{
  const pack=JSON.parse(fs.readFileSync('app/pack0.json'));
  for(const file of ['arcana/js/characterImport.js','arcana/js/snapshotCache.js'])
    assert.deepEqual(Buffer.from(pack['/'+file][1],'base64'),fs.readFileSync(file));
});
