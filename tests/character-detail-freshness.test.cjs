const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const {test}=require('node:test');

test('title rates only expose validated counts for known categories',()=>{
  const source=fs.readFileSync('supabase/functions/character-profile-snapshot/index.ts','utf8');
  const code=source.slice(source.indexOf('function titleCollection('),source.indexOf('function overviewPayload('));
  const parse=vm.runInNewContext(stripTypeScriptTypes(code)+'\ntitleCollection');
  assert.equal(parse({ownedCount:1,totalCount:0}),null);
  assert.equal(parse({ownedCount:2,totalCount:1}),null);
  const data=parse({ownedCount:435,totalCount:490,titleList:[
    {equipCategory:'Defense',ownedCount:146,totalCount:163},
    {equipCategory:'Attack',ownedCount:147,totalCount:167,statList:['ignored']},
    {equipCategory:'Etc',ownedCount:142,totalCount:160}
  ]});
  assert.deepEqual(Array.from(data.groups,r=>[r.category,r.owned,r.total]),[['Attack',147,167],['Defense',146,163],['Etc',142,160]]);
  assert.equal(data.groups[0].statList,undefined);
});

test('latest profile fields follow the observation time without replacing per-mode metrics',async()=>{
  const source=fs.readFileSync('ui/kinojo-character-detail-refresh.js','utf8');
  const base={fetchedAt:'2026-12-14',profile:{titleName:'',combatPower:42},baseStats:[338],petwing:{},arcana:[{slotPos:10,id:20}],daevanion:[]};
  const manual={available:true,profile:{titleName:'old',combatPower:3},baseStats:[322],petwing:{wing:{}},arcana:[{slotPos:10,id:10}],arcanaSetEffects:['set'],daevanion:[1]};
  const api={getLiveCharacterProfile:async()=>base};
  const ctx=vm.createContext({window:{KinojoSupabase:api},invoke:async()=>manual});
  vm.runInContext(source.slice(source.indexOf('  function mergeProfilePreserving'),source.indexOf('  function invoke('))+
    source.slice(source.indexOf('  function setupOverviewBridge(){'),source.indexOf('  function resetModalIdentity(){'))+'\nsetupOverviewBridge();',ctx);
  for(const when of ['2026-11-18',base.fetchedAt,null,'invalid','2026-12-15']){
    manual.detailRefresh={refreshedAt:when};
    const result=await api.getLiveCharacterProfile('overview');
    const latest=when==='2026-12-15'?manual:base;
    for(const key of ['baseStats','petwing','arcana','daevanion'])assert.equal(result[key],latest[key]);
    assert.equal(result.profile.titleName,latest.profile.titleName);
    assert.equal(result.profile.combatPower,42);
    assert.equal(result.arcanaSetEffects.length,latest===manual?1:0);
  }
  manual.available=false;
  assert.equal(await api.getLiveCharacterProfile('overview'),base);
});
