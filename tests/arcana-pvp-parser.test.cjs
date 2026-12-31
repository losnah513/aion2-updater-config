// Synthetic official payloads, real PostgreSQL parser, no network.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {stripTypeScriptTypes}=require('node:module')
const read=file=>fs.readFileSync(file,'utf8')
const source=stripTypeScriptTypes(read('supabase/functions/character-detail-refresh/index.ts').split('Deno.serve(')[0])
const gear=n=>({equipment:{equipmentList:Array.from({length:10},(_,i)=>({name:i<n?'아칸 백부장의 장비':'일반 장비'}))}})
const title=desc=>({title:{titleList:[{equipStatList:[{desc:'생명력'}, {desc}]}]}})
test('Arcana uses only confirmed parser results and fails closed',async()=>{
 const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite')
 const db=new PGlite()
 try{
  await db.exec('create schema extensions')
  await db.exec(read('tests/fixtures/character-parser-json-helpers.sql'))
  await db.exec(read('tests/fixtures/character-refresh-parser.sql').split('CREATE OR REPLACE FUNCTION public.kinojo_payload_gear_diagnosis')[0])
  await db.exec(read('supabase/migrations/20261216014200_pvp_title_or_five.sql').split('CREATE OR REPLACE FUNCTION public.kinojo_extract_aion_stats_from_text')[0])
  const ctx=vm.createContext({Deno:{env:{get:()=>''}},URL,console})
  vm.runInContext(source,ctx)
  ctx.rpc=async(name,args)=>{
    assert.equal(name,'kinojo_extract_aion_pvp_dom')
    return (await db.query('select kinojo_extract_aion_pvp_dom($1,null) as gear',[args.p_html])).rows[0].gear
  }
  for(const [n,t,g] of [[0,'PVP 피해 내성','PVP'],[4,'PVE 피해 증폭','PVE'],[5,'','PVP'],[0,'PVP 피해 증폭','PVP'],[0,'PVP 회피','PVE']])
    assert.equal(await ctx.arcanaGear(title(t),gear(n)),g)
  assert.equal(await ctx.arcanaGear(title('PVP 피해 증폭'),{}),'UNKNOWN')
  ctx.rpc=async()=>({gearType:'PVP',gearParseStatus:'UNKNOWN'})
  assert.equal(await ctx.arcanaGear({},gear(6)),'UNKNOWN')
  ctx.rpc=async()=>{throw Error('offline')}
  assert.equal(await ctx.arcanaGear({},gear(6)),'UNKNOWN')
 }finally{await db.close()}
})
