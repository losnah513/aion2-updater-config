const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
for(const name of ['character-profile-snapshot','character-detail-refresh']){
 const source=fs.readFileSync(`supabase/functions/${name}/index.ts`,'utf8');
 const context=vm.createContext({Deno:{env:{get:()=>''},serve:()=>{}},Response,URL,fetch:()=>{throw Error('unexpected network')},setTimeout,clearTimeout});
 vm.runInContext(stripTypeScriptTypes(source,{mode:'transform'})+'\nglobalThis.items=equipmentItems;',context);
 const equipmentList=['MainHand','Torso','Ring1','Ring2','Boots','Gloves','EarringL','EarringR'].map((slotPosName,i)=>({
   slotPosName,slotPos:i+1,id:100+i,name:slotPosName,enchantLevel:20,exceedLevel:4
 }));
 const skinList=[
   {slotPosName:'Torso',slotPos:1,name:'robe'},
   {slotPosName:'Main_Hand',slotPos:2,name:'orb'},
   {slotPosName:'RingR',slotPos:3,name:'right ring'},
   {slotPosName:'RingL',slotPos:4,name:'left ring'},
   {slotPosName:'Cape',slotPos:5,name:'not boots'},
   {slotPos:6,name:'gloves'},
   {slotPosName:'Earring2',slotPos:7,name:'right earring'},
   {slotPosName:'Earring1',slotPos:8,name:'left earring'}
 ].map((skin,i)=>({...skin,id:200+i,icon:'icon-'+i}));
 const matched=context.items({equipment:{equipmentList,skinList}});
 const expected=[1,0,3,2,null,5,7,6];
 for(const item of matched){
   const skin=skinList[expected[item.slotPos-1]];
   assert.equal(item.skinName,skin?.name||'',name+' '+item.slotPosName);
   assert.equal(item.skinId,skin?.id??null);
   assert.equal(item.skinIcon,skin?.icon||'');
   assert.equal(item.enchantLevel,20);
   assert.equal(item.exceedLevel,4);
 }
 console.log('PASS',name,'appearance by slot name, paired accessories and unnamed fallback');
 for(const slotPosName of ['Orb','MagicBook','Bow','DaggerMain','SwordMain','MaceMain','Staff','Greatsword']){
   const [weapon,offhand]=context.items({equipment:{equipmentList:[equipmentList[0],{id:102,slotPosName:'SubHand',slotPos:2}],skinList:[
    {slotPosName:'Helmet',slotPos:1,name:'helmet'},{slotPosName:'Shoulder',slotPos:2,name:'shoulder'},{slotPosName,slotPos:18,name:'weapon'}
   ]}});
   assert.equal(weapon.skinName,'weapon');
   assert.equal(offhand.skinName,'');
 }
 const list=[['Pendant',9],['Seal2',26],['Bracelet2',16],['Seal1',25]].map(([slotPosName,slotPos],i)=>({slotPosName,slotPos,id:i+1,name:slotPosName,enchantLevel:10,exceedLevel:3}));
 const rows=context.items({equipment:{equipmentList:list}});
 assert.deepEqual(Array.from(rows,r=>r.slotPosName),['Bracelet2','Seal1','Seal2','Pendant']);
 assert.deepEqual(Array.from(rows.filter(r=>r.slotPosName.startsWith('Seal')),r=>[r.slotPos,r.slotLabel,r.category,r.group,r.enchantLevel,r.exceedLevel]),[[25,'인장 1','accessory','accessory',10,3],[26,'인장 2','accessory','accessory',10,3]]);
 assert.equal(context.items({equipment:{equipmentList:list.filter(r=>!r.slotPosName.startsWith('Seal'))}}).length,2,'no fabricated unequipped items');
 console.log('PASS',name,'seal category/order/labels/enchantment and old equipment');
}
// An older manual detail collection must not erase a newly equipped seal.
(async()=>{
 const source=fs.readFileSync('ui/kinojo-character-detail-refresh.js','utf8');
 for(const baseDate of ['2026-09-09','2026-09-01']){
  const base={fetchedAt:baseDate,equipment:[{slotPos:25}],arcana:[]};
  const manual={available:true,detailRefresh:{refreshedAt:'2026-09-08'},equipment:[],arcana:[]};
  const c=vm.createContext({window:{KinojoSupabase:{getLiveCharacterProfile:async()=>base}},invoke:async()=>manual,newestTimestamp:()=>baseDate,mergeProfilePreservingLatestMetrics:()=>({})});
  vm.runInContext(source.slice(source.indexOf('  function setupOverviewBridge(){'),source.indexOf('  function resetModalIdentity(){'))+'\nsetupOverviewBridge();',c);
  const result=await c.window.KinojoSupabase.getLiveCharacterProfile('overview');
  assert.equal(result.equipment.length,baseDate==='2026-09-09'?1:0);
 }
 console.log('PASS overview freshness preserves newly equipped seals and newer removals');
})().catch(e=>{console.error(e);process.exitCode=1});
