'use strict';
const assert=require('node:assert/strict');
(async()=>{
 const db=new(require(process.env.PGLITE_MODULE||'@electric-sql/pglite').PGlite)();
 try{
  const api=await require('./helpers/sanctuary-balanced-db.cjs')(db);
  await api.seedTeam();
  await db.exec("update public.sanctuary_master set code='kaldrix' where id=1;insert into public.server_master values(2003,'another',2,true)");
  const model=await api.model();
  Object.assign(model,{title:'fixture',activity:'raid',mode:'PARTICIPATION',joinPolicy:'INSTANT',placementMode:'MANUAL',compositionRulesVersion:2,teamEditorContract:554,leaseToken:'fixture-lease',schedule:{kind:'WEEKLY',startsOn:'2026-11-04',weekdays:[3],startsAt:'21:00',durationMinutes:30}});
  let root;
  for(const [i,force] of model.composition.entries()){
   const id=await db.query(`insert into private.sanctuary_management_official_candidates_v432
    (candidate_id,actor_member_id,team_id,requested_character_name,character_name,server_id,server_name,race_id,class_name,char_key,official_character_id,detail_url,official_payload)
    values(gen_random_uuid(),1,100,'outside','outside',$1,$2,2,'CLERIC',$3,$4,'https://example.invalid/verified',jsonb_build_object('pveCombatPower',9876543,'pveItemLevel',5000)) returning candidate_id`,
    [2002+i,i?'another':'fixture','outside-key-'+i,'verified-id-'+i]);
   const {guestId}= (await db.query("select public.kinojo_sanctuary_management_team_guest_v554('fixture-1',100,$1,null) result",[id.rows[0].candidate_id])).rows[0].result.character;
   root ||= 'g:'+guestId;
   Object.assign(force.slots[0],{guestId,assignmentKind:'TEAM_GUEST',familyRoot:root,familyRole:i?'ALT':'MAIN',bossRoles:{boss1:i?'9>12':'3>3',boss2:[2,5]}});
  }
  assert.equal((await api.call(model)).ok,true);
  const saved=(await api.model()).composition.map(f=>f.slots[0]);
  assert.deepEqual(saved.map(s=>s.familyRoot),[root,root]);
  assert.deepEqual(saved.map(s=>s.familyRole),['MAIN','ALT']);
  assert.deepEqual(saved.map(s=>s.bossRoles),model.composition.map(f=>f.slots[0].bossRoles));
  assert.equal((await db.query("select count(*)::int n from public.character_master where character_name='outside'")).rows[0].n,0);
  console.log('PASS paired guests, same name on different servers, family and role readback without member registration');
 }finally{await db.close()}
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1});
