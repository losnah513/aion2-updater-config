const assert=require('node:assert/strict');
global.window=global;
global.localStorage={getItem:()=>null};
for(const name of ['state','api','skillTargetRules','skillSelector','classService','classSelector','pveSample','gearPlan','cardEditor']){
  require('../arcana/js/'+name+'.js');
}
const a=ArcanaApp, s=a.state, p=a.gearPlan;
Object.assign(s,a.api.getFallbackData());
s.currentClassKey='brawler';
s.hasSelectedClass=true;
a.classSelector.applyClassSkillData('brawler');
const types=s.arcanaTypes;
const empty={types,cards:{},rings:{ring1:[],ring2:[]},gear:{},pools:s.skillsByArcana};
const names=['폭주','폭렬권','연환권','승천타','회전각'];
const active=skill=>({skill,base:14,learned:10,board:4,goal:20});
const samePool={...empty,targets:names.map(active)};
const plan=p.recommend(samePool);
assert.ok(plan.routes.every(r=>r.meta.ok && r.meta.replacement.length));
a.kinoCaps={ring1:0,ring2:0};
const keep=p.recommend(samePool);
delete a.kinoCaps;
assert.deepEqual(keep.meta.rows.map(r=>r.finalLevel),[20,20,20,20,17]);
assert.equal(keep.meta.rows[4].shortage,3);
assert.ok(!keep.meta.rows.some(r=>r.tip?.includes('20 → 16')));
assert.match(keep.meta.rows[4].reason,/양피지/);
assert.equal(keep.meta.ok,false);
assert.ok(!keep.meta.advice.some(x=>x.includes('모두 유지해도 목표를 달성')));
s.recommendationMeta=keep.meta;
assert.match(a.cardEditor.getGuideText(),/회전각 3 부족/);
const gear=Object.fromEntries(Object.keys(p.gearNames).map(k=>[k,[]]));
const passives=['위세','폭주 증폭'].map((skill,i)=>({...active(skill),goal:i?32:36,passive:true}));
assert.deepEqual(p.recommend({...empty,gear,targets:passives}).meta.rows.map(r=>r.finalLevel),[36,32]);
const seven=a.skillSelector.ranked(s.activeSkills).slice(0,7).map(x=>active(x.skill));
const mixed=p.recommend({...empty,gear,targets:[...seven,...passives],manual:true});
assert.equal(mixed.meta.ok,false);
for(const route of mixed.routes)assert.ok(route.meta.rows.slice(0,7).every(r=>r.finalLevel===20));
assert.deepEqual(mixed.meta.rows.slice(7).map(r=>r.finalLevel),[32,28]);
// Even for an impossible set, 20 precedes 16 and passive targets.
const constrained={...empty,gear,pools:{...empty.pools,성배:[],천칭:[],양피지:['A','B','C','D','E']},
  targets:[...['A','B','C','D'].map(active),{...active('E'),goal:16},...passives]};
const fixed16=p.recommend(constrained);
assert.deepEqual(fixed16.meta.rows.map(r=>r.skill),['A','B','C','D','E','위세','폭주 증폭']);
assert.deepEqual(fixed16.meta.rows.slice(0,5).map(r=>r.finalLevel),[20,19,17,17,16]);
const balanced=p.recommend({...empty,gear,targets:[...names.slice(0,3).map(active),{...active(names[3]),goal:16},...passives]});
for(const route of balanced.routes){
  assert.deepEqual(route.meta.rows.slice(0,4).map(r=>r.finalLevel),[20,20,20,16]);
  assert.ok(!route.meta.rows.some(r=>r.tip?.includes('목표 해제')));
}
const under=p.recommend({...empty,targets:[{...active('폭주'),base:3,learned:3,board:0}]});
assert.equal(under.meta.rows[0].finalLevel,17);
assert.match(under.meta.rows[0].tip,/기본 투자/);
assert.match(under.meta.rows[0].tip,/데바니온/);
for(const result of [plan,mixed,under])for(const route of result.routes){
  assert.equal(route.meta.changes.total,route.meta.edits.length);
  for(const [type,slots] of Object.entries(route.cards)){
    assert.ok(slots.length<=4 && new Set(slots.map(t=>t.skill)).size===slots.length);
    assert.ok(slots.every(t=>s.skillsByArcana[type].includes(t.skill)&&t.level>=1&&t.level<=4));
    assert.ok(slots.reduce((n,t)=>n+t.level-1,0)<=5);
  }
  for(const r of route.meta.rows){
    assert.equal(r.finalLevel,r.current+r.bonus+r.equipment+r.cardTotal);
    assert.equal(r.shortage,Math.max(0,r.targetLevel-r.finalLevel));
  }
}
s.selectedTargetSkills=['비각','폭주'];
s.targetSkillLevels={'비각':20,'폭주':20};
s.passiveTargets=[];
s.ownedCards={성배:[{skill:'폭주',level:4}]};
s.equipmentOptions={ring1:[{skill:'폭주',level:1}],ring2:[]};
s.importedCharacter={equipped:{gear:{},rings:s.equipmentOptions},levels:{폭주:14,비각:14},
  breakdown:{폭주:{equipment:2,board:4,learned:10},비각:{equipment:0,board:4,learned:10}}};
const loaded=p.generate();
assert.deepEqual(loaded.meta.rows.map(t=>t.skill),['폭주','비각']);
assert.equal(loaded.meta.rows[0].finalLevel,20);
assert.equal(loaded.meta.rows[0].equipment,2);
// Independent brute-force oracle for two shared cards and three priority goals.
const pool={성배:['A','B','C'],천칭:['A','B','C']};
const vectors=[];
for(let x=0;x<=4;x++)for(let y=0;y<=4;y++)for(let z=0;z<=4;z++){
  if([x,y,z].reduce((n,v)=>n+Math.max(0,v-1),0)<=5)vectors.push([x,y,z]);
}
const sums=vectors.flatMap(v=>vectors.map(w=>w.map((n,i)=>n+v[i])));
for(let i=1;i<=8;i++)for(let j=1;j<=8;j++)for(let k=1;k<=8;k++){
  const goals=[i,j,k];
  const targets=['A','B','C'].map((skill,index)=>({skill,goal:goals[index],base:0}));
  const fit=p.fit({...empty,pools:pool,targets},[0,0],{left:900000});
  const best=sums.reduce((n,v)=>Math.max(n,100*Math.min(i,v[0])+10*Math.min(j,v[1])+Math.min(k,v[2])),0);
  assert.equal(fit.targets.reduce((n,t)=>n*10+t.goal,0),best);
}
console.log('Arcana priority, equipment, passive, trade and 512 oracle checks passed');

// Two targets compete for a single removable skill. Never spend a protected stat.
s.currentClassKey='chanter';
const goals=['충격 적중','바람의 약속'].map(skill=>({...active(skill),goal:15,passive:true}));
const option=skill=>({skill,level:1});
const protectedStats=['완벽','강타','공격력 증가','전투 속도','피해 증폭','공격력','알 수 없음'].map(name=>({name}));
const setup={...empty,pools:{},gear:{Helmet:[],Gloves:[option('고취의 주문')]},
  stats:{Helmet:protectedStats,Gloves:protectedStats},targets:goals};
const shared=p.recommend(setup).meta;
assert.deepEqual(shared.rows.map(r=>r.finalLevel),[15,14]);
assert.deepEqual(shared.edits,[{part:'장갑',from:'고취의 주문 +1 (목표 외 스킬 37/90)',to:'충격 적중 +1'}]);
const swapped=p.recommend({...setup,targets:[...goals].reverse()}).meta;
assert.equal(swapped.edits[0].to,'바람의 약속 +1');
const keepBoth=p.recommend({...setup,gear:{Helmet:[option('바람의 약속')],Gloves:[option('바람의 약속'),option('고취의 주문')]},
  stats:{...setup.stats,Helmet:[...protectedStats,{name:'비행력'}]}}).meta;
assert.deepEqual(keepBoth.edits,shared.edits);
const ranked=p.recommend({...setup,targets:goals.slice(0,1),
  gear:{Helmet:[option('공격 준비')],Gloves:[option('고취의 주문')]}}).meta;
assert.deepEqual(ranked.edits,shared.edits);
const pair=p.recommend({...setup,stats:{...setup.stats,Gloves:[{name:'방어력',value:126}]}}).meta;
assert.deepEqual(pair.rows.map(r=>r.finalLevel),[15,15]);
assert.deepEqual(pair.edits.map(e=>e.from),['고취의 주문 +1 (목표 외 스킬 37/90)','방어력 126 (보조 옵션 0/9)']);
assert.equal(pair.affected.armor,1);
console.log('PVE option preservation, rank and exclusive slot checks passed');

// All nine samples use equipped items, not players, as denominators.
let players=0;
for(const {key} of a.classService.list){
  s.currentClassKey=key;
  const policy=p.pvePolicy(), sample=a.pveSample[key];
  players+=sample.n;
  for(const [skill,count] of Object.entries(sample.passives)){
    assert.equal(policy.passive(skill).count,count);
    assert.equal(policy.keepScore(skill),count/(10*sample.n));
  }
  for(const [skill,count] of Object.entries(sample.ringSkills)){
    assert.equal(policy.keepScore(skill),count/(2*sample.n));
  }
  assert.equal(policy.stat('귀걸이 2','공격력').total,2*sample.n);
  assert.equal(policy.stat('장갑','완벽').high,true);
  assert.equal(policy.stat('투구','공격력 증가').high,true);
}
assert.equal(players,73);
function choose(key,skill,slots,stats){
  s.currentClassKey=key;
  return p.recommend({...empty,pools:{},gear:{Earring2:slots.map(option)},
    stats:{Earring2:stats.map(name=>({name}))},targets:[{...active(skill),passive:true,goal:15}]}).meta;
}
const shield=choose('templar','격앙',[],['막기','강타','완벽','공격력 증가','피해 내성']);
assert.equal(shield.edits.length,0);
assert.equal(shield.rows[0].shortage,1);
assert.match(choose('gladiator','노련한 반격',[],['막기']).edits[0].from,/막기.*2\/16/);
assert.match(choose('assassin','배후 강타',['빈틈 노리기','각오'],['비행력']).edits[0].from,/각오/);
assert.match(choose('assassin','배후 강타',['빈틈 노리기'],['방어력','비행력']).edits[0].from,/비행력/);
assert.match(choose('assassin','배후 강타',['빈틈 노리기'],['방어력']).edits[0].from,/방어력/);
const careful=choose('assassin','배후 강타',['빈틈 노리기'],['완벽']);
assert.match(careful.edits[0].from,/주의.*100\/100/);
assert.ok(careful.advice.some(x=>x.includes('빈틈 노리기')&&x.includes('80%')));
assert.equal(choose('assassin','배후 강타',['미확인'],['완벽']).edits.length,0);
s.currentClassKey='brawler';
const ringChoice=p.recommend({...empty,pools:{},rings:{ring1:['폭주','태풍 연타'].map(option),ring2:[]},
  targets:[{...active('비각'),goal:15}]});
assert.deepEqual(ringChoice.rings[0].map(x=>x.skill).sort(),["폭주","태풍 연타"].sort());
console.log('9-class PVE, protected block, fallback warnings and ring priorities passed');

const passiveTop={
  gladiator:['노련한 반격','살기 파열','충격 적중'],
  templar:['격앙','모욕의 포효','충격 적중'],
  assassin:['배후 강타','강습 자세','빈틈 노리기'],
  ranger:['집중의 눈','사냥꾼의 결의','사냥꾼의 혼'],
  sorcerer:['불꽃의 로브','냉기의 로브','불의 표식'],
  elementalist:['원소 결집','정령 타격','정령 강림'],
  chanter:['바람의 약속','충격 적중','공격 준비'],
  cleric:['찬란한 가호','대지의 은총','주신의 은총'],
  brawler:['위세','폭주 증폭','충격 적중']
};
for(const {key} of a.classService.list){
  s.currentClassKey=key;
  const {active,passive}=a.classSelector.resolveClassSkillData(key);
  const ranks=a.skillSelector.ranked([...passive].reverse(),true);
  assert.deepEqual(ranks.map(x=>x.rank),[1,2,3,4,5,6,7,8,9,10],key);
  assert.deepEqual(ranks.slice(0,3).map(x=>x.skill),passiveTop[key],key);
  assert.equal(a.skillSelector.ranked([passiveTop[key][2]],true)[0].rank,3);
  assert.deepEqual(a.skillSelector.ranked(active).map(x=>x.skill.replace(/\s/g,'')),
    a.skillSelector.preferences[key][0].split(' '));
}
console.log('9 passive rankings verified, active order unchanged');

// A six-slot ring may still require replacement even when its size is unchanged.
const fullRing=prefix=>Array.from({length:6},(_,i)=>option(prefix+i));
const worn={ring1:fullRing('L'),ring2:fullRing('R')};
const lockedInput={...empty,pools:{},rings:worn,targets:[{...active('비각'),goal:16}]};
const scenarios=p.recommend(lockedInput);
assert.deepEqual(scenarios.routes.map(x=>x.meta.replacement.length),[0,1,2]);
assert.deepEqual(scenarios.routes.map(x=>x.meta.rows[0].finalLevel),[14,15,16]);
assert.deepEqual(scenarios.rings,[fullRing('L'),fullRing('R')]);
assert.equal(scenarios.meta.edits.length,0);
assert.match(scenarios.routes[1].meta.label,/반지 옵션 1곳 변경/);
assert.ok(scenarios.routes[2].meta.advice.some(x=>x.includes('변경 전 14 → 변경 후 16')));
for(const index of [0,1]){
  const rings={ring1:fullRing('L'),ring2:fullRing('R')};
  const key='ring'+(index+1);
  rings[key][0]=option('비각');
  const result=p.recommend({...lockedInput,rings});
  assert.equal(result.meta.rows[0].equipment,1);
  assert.equal(result.routes[1].meta.rows[0].equipment,2);
  assert.deepEqual(result.routes[1].meta.replacement,['반지 '+(2-index)]);
  assert.deepEqual(result.routes[1].rings[index],rings[key]);
  assert.equal(result.routes.length,2);
}
assert.equal(p.recommend({...lockedInput,rings:{ring1:[option('비각')],ring2:[option('비각')]}}).routes.length,1);
console.log('Locked options and one/two ring upgrades passed');

// Same goal and edit count: replace an optional skill first, then lower stats.
{
  const item=options=>({options,capacity:options.length,expanded:false,statCount:options.length-1});
  const stats=['공격력 20','치명타 22','명중 19','지식 22'];
  const ring=item(['기존 +1',...stats]);
  for(let count=1;count<=5;count++){
    const plans=p.recommend({...empty,pools:{},rings:{ring1:[option('기존')],ring2:[option('기존')]},
      ringItems:{ring1:ring,ring2:ring},
      targets:names.slice(0,count).map(skill=>({...active(skill),base:15,goal:16}))});
    const removed=plans.routes[1].meta.edits.map(e=>e.from);
    assert.deepEqual(removed,['1번 · 기존 +1','5번 · 지식 22','4번 · 명중 19','3번 · 치명타 22','2번 · 공격력 20'].slice(0,count));
  }
  assert.equal(p.statRank('치명타 저항 20'),0);
  assert.equal(p.statRank('공격력 +20'),3);
  const policy={passive:()=>({count:1,total:1,high:true}),stat:()=>({count:0,total:1})};
  const targets=['A','B','C','D'].map((skill,i)=>({skill,passive:true,base:14,goal:36-i}));
  const alloc=p.gearAllocation({gear:{Earring2:['B','C','D','기존'].map(option)},
    gearMeta:{Earring2:{slots:5}},stats:{Earring2:[{name:'공격력',value:24}]},targets,policy});
  assert.equal(alloc.plans.get('1,0,0,0').edits[0].from,'기존 +1');
  const choices=[];
  p.gearAllocation({gear:{Shoulder:[{...option('기존'),added:true}]},gearMeta:{Shoulder:{slots:7}},
    stats:{Shoulder:['공격력 증가','치명타 피해 증폭','공격력','치명타','명중','비행력'].map(name=>({name}))},
    targets,policy,collect:choices});
  assert.deepEqual(choices.map(x=>x.from),['기존 +1','비행력','명중','치명타','공격력']);
}

require('../arcana/js/setSample.js');
const sample=a.setSample;
for(const {key} of a.classService.list){
  const ranks=[];
  for(const group of sample.classes[key]){
    assert.equal(group.count,group.variants.flatMap(x=>x.ranks).length);
    for(const variant of group.variants){
      ranks.push(...variant.ranks);
      assert.equal(variant.sets.length,10);
      variant.sets.forEach((set,i)=>assert.ok(sample.icons[set+' '+sample.types[i]]));
    }
  }
  assert.deepEqual(ranks.sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
}
const grail={'성배':['회전격','생명의 축복','생존 의지','충격 적중'].map(option)};
const desired={'성배':[option('충격 적중'),{skill:'바람의 약속',level:4},{skill:'격파쇄',level:3},option('쾌유의 주문')]};
const four=p.cardRows(['성배'],grail,desired);
assert.deepEqual(four.map(r=>r.status),['변경','변경','변경','유지']);
assert.equal(four[3].to,'충격 적중 +1');
assert.equal(p.cardRows(['성배'],{},grail,['성배'])[0].status,'확인 필요');
assert.equal(p.cardRows(['성배'],{},{성배:desired.성배.slice(1)}).at(-1).status,'자유 선택');
assert.equal(loaded.meta.cardRows.length,24);
console.log('All classes, rank samples and four-slot comparison passed');


// Every ordered 36/32 pair, with a base of 14 and ten eligible gear pieces.
let pairs=0;
for(const {key} of a.classService.list){
  s.currentClassKey=key;
  a.classSelector.applyClassSkillData(key);
  const pools=s.skillsByArcana;
  for(const first of s.passiveSkills)for(const second of s.passiveSkills){
    if(first===second)continue;
    const goals=[first,second].map((skill,i)=>({...active(skill),goal:i?32:36,passive:true}));
    const result=p.recommend({...empty,gear,pools,targets:goals});
    assert.deepEqual(result.meta.rows.map(x=>x.finalLevel),[36,32]);
    const shared=skill=>['성배','천칭'].map(k=>result.cards[k].find(x=>x.skill===skill)?.level);
    assert.deepEqual(shared(first),[4,4]);
    const same=pools.종.includes(first)===pools.종.includes(second);
    assert.deepEqual(shared(second).sort(),same?[2,3]:[2,2]);
    for(const slots of Object.values(result.cards)){
      assert.ok(slots.length<=4 && slots.reduce((n,x)=>n+x.level-1,0)<=5);
    }
    pairs++;
  }
}
assert.equal(pairs,810);
console.log('810 passive pairs and active 16 floors passed');

// A lower learned level and unavailable equipment must not be counted as free points.
const limitedGear=p.recommend({...empty,gear,stats:{},targets:[{...passives[0],base:13,learned:9}]});
assert.equal(limitedGear.meta.rows[0].finalLevel,25);
assert.equal(limitedGear.meta.rows[0].equipment,0);
assert.equal(limitedGear.meta.rows[0].shortage,11);
const unavailable=p.recommend({...empty,gear,pools:{...empty.pools,천칭:[]},targets:passives});
assert.equal(unavailable.meta.rows[0].finalLevel,32);
assert.deepEqual(unavailable.cards.천칭,[]);

// Recommend an actual ten-piece layout, never independent per-slot modes.
for(const {key} of a.classService.list){
  const ref=a.cardEditor.rankedSet(key);
  const groups=sample.classes[key];
  const all=groups.flatMap(g=>g.variants);
  const exact=all.find(v=>sample.types.every((type,i)=>ref.names[type]===v.sets[i]+' '+type));
  assert.ok(exact && groups[0].variants.includes(exact));
  assert.deepEqual(ref.ranks,exact.ranks);
  const counts=new Map();
  for(const v of groups[0].variants){
    const id=v.sets.slice(0,6).join('|');
    counts.set(id,(counts.get(id)||0)+v.ranks.length);
  }
  assert.equal(counts.get(exact.sets.slice(0,6).join('|')),Math.max(...counts.values()));
}
const ref=a.cardEditor.rankedSet('chanter');
assert.deepEqual(sample.types.slice(0,6).map(t=>ref.names[t]),
  ['수호의 성배','수호의 양피지','징벌의 나침반','징벌의 종','징벌의 거울','징벌의 천칭']);
assert.deepEqual(ref.ranks,[1,4]);
s.importedCharacter={equipped:{cardNames:{성배:'활력의 성배',양피지:'수호의 양피지'}}};
assert.equal(a.cardEditor.recommendedItem('성배',ref).status('유지'),'동일 옵션');
assert.equal(a.cardEditor.recommendedItem('양피지',ref).status('유지'),'유지');
assert.equal(a.cardEditor.recommendedItem('성배',null).name,'활력의 성배');
assert.equal(a.cardEditor.rankedSet('unknown'),null);
console.log('Nine class set recommendations and equipped item fallback passed');

// Skill changes should survive inheritance whenever a normal slot can be used.
{
  const skills=['A','B','C','D','E','F','G'];
  const fixture=(expanded,last='치명타 22')=>{
    const known=skills.slice(0,5).map(skill=>({skill,level:1}));
    const options=[...known.map(x=>x.skill+' +1'),'공격력 16',...(expanded?[last]:[])];
    const item={name:'기룡왕의 반지',grade:'Epic',capacity:options.length,expanded,options,statCount:options.length-5};
    if(expanded)item.extraIndex=6;
    a.kinoCaps={ring1:item.capacity,ring2:0};
    return {...empty,pools:{},rings:{ring1:known,ring2:[]},ringItems:{ring1:item},
      targets:skills.slice(0,6).map(skill=>({...active(skill),base:19}))};
  };
  for(const expanded of [false,true]){
    const data=fixture(expanded);
    const m=p.recommend(data).meta;
    assert.deepEqual(m.edits,[
      {part:'반지 1',from:'6번 · 공격력 16',to:'F +1'},
      {part:'반지 1',from:expanded?'7번 · 치명타 22':'7번 · 확장 슬롯',to:'공격력 16'}
    ]);
    assert.equal(m.changes.total,2);
    assert.ok(!m.slotWarning && m.rows.every(x=>x.finalLevel===20));
  }
  const full=fixture(true);
  full.targets.push({...active('G'),base:19});
  const m=p.recommend(full).meta;
  assert.match(m.slotWarning,/계승.*반지 1/);
  assert.ok(m.rows.every(x=>x.finalLevel===20));
  delete a.kinoCaps;
}
{
 const stats={Earring1:[{name:'완벽',value:10},{name:'공격력',value:16},{name:'치명타',value:22,added:true}],slotLayout:{Earring1:{slots:3}}};
 const input={...empty,stats,pools:{},gear:{Earring1:[]},targets:[{skill:'위세',base:14,goal:15,passive:true}]};
 const m=p.recommend(input).meta;
 assert.deepEqual(m.edits,[
   {part:'귀걸이 1',from:'공격력 16',to:'위세 +1'},
   {part:'귀걸이 1',from:'치명타 22 (추가 슬롯)',to:'공격력 16'}
 ]);
 assert.equal(m.rows[0].finalLevel,15);
}

// The displayed maximum must have a witness with all six active goals intact.
{
  a.kinoCaps={ring1:7,ring2:7};
  for(const key of Object.keys(a.classSelector.cardGroups)){
    s.currentClassKey=key;a.classSelector.applyClassSkillData(key)
    const types=s.arcanaTypes,pools=s.skillsByArcana
    const active=Array.from({length:6},(_,i)=>({skill:pools[i%2?'양피지':'나침반'][i>>1],base:14,goal:20}))
    const gear=Object.fromEntries(Object.keys(p.gearNames).map(k=>[k,[]]))
    for(const second of [pools.종[1],pools.거울[0]]){
      const targets=[{skill:pools.종[0],goal:36,base:14,passive:true},{skill:second,goal:34,base:14,passive:true},...active]
      const input={types,pools,gear,targets,cards:{},rings:{ring1:[],ring2:[]}}
      const rec=p.recommend(input)
      const level=rec.meta.rows.find(t=>t.skill===second).finalLevel
      const check=n=>a.jointFit({...input,targets:targets.map(t=>t.skill===second?{...t,goal:n}:t)},[7,7])
      assert.ok(check(level));assert.equal(check(level+1),null)
      assert.equal(rec.meta.rows.find(x=>x.skill===pools.종[0]).finalLevel,36)
      for(const r of rec.routes){
        for(const x of active)assert.equal(r.meta.rows.find(y=>y.skill===x.skill).finalLevel,20)
      }
    }
  }
  s.currentClassKey='elementalist';
  a.classSelector.applyClassSkillData('elementalist');
  const gear=Object.fromEntries(Object.keys(p.gearNames).map((key,i)=>[key,
    [i<8?'정령 타격':'침식','정령 강림'].map(skill=>({skill,level:1}))]));
  for(const erosion of [false,true]){
    const targets=['정령 타격','정령 강림','침식'].slice(0,erosion?3:2)
      .map((skill,i)=>({skill,goal:[36,27,16][i],passive:true,base:14}));
    const m=p.recommend({...empty,gear,stats:{},pools:s.skillsByArcana,targets,cards:{거울:[{skill:'침식',level:2}]}}).meta;
    assert.deepEqual(m.rows.map(x=>x.finalLevel),targets.map(x=>x.goal));
  }
  delete a.kinoCaps;
}
console.log('Expansion placement, nine-class active reservations and erosion regression passed');

{
  // The API lists the added skill before both normal stats.
  const skills=['화염 전소','원소 융합','협공: 저주','소환: 물의 정령','냉기 충격']
    .map((name,i)=>({name,level:1,added:i===4}));
  const stats=[{name:'공격력',value:20},{name:'치명타',value:22}];
  const parts=[{slot:'Ring1',name:'기룡왕의 반지',grade:'Epic',skills,stats},
    {slot:'Ring2',grade:'Unique',skills:skills.slice(0,3),stats}];
  const eq=p.read({skillSources:{parts}},'elementalist');
  assert.deepEqual(eq.ringItems.ring1.options.slice(-3),['공격력 20','치명타 22','냉기 충격 +1']);
  assert.equal(eq.ringItems.ring1.extraIndex,6);
  assert.equal(p.ringPlan(eq.ringItems.ring2,5).expanded,true);
  assert.deepEqual(p.ringPlan({grade:'Unique',capacity:4},4),{capacity:5,expanded:false});
  const result=p.recommend({...empty,...eq,pools:{},targets:[{skill:'냉기 충격',base:15,goal:16}]});
  assert.equal(result.meta.changes.total,0);
  assert.deepEqual(result.meta.replacement,[]);
  assert.match(result.meta.slotWarning,/냉기 충격/);
  const passive=p.recommend({...empty,pools:{},gear:{Earring1:[{skill:'정령 강림',level:1,added:true}]},
    stats:{Earring1:stats},targets:[{skill:'정령 강림',passive:true,base:15,goal:16}]});
  assert.equal(passive.meta.changes.total,0);
  assert.match(passive.meta.slotWarning,/정령 강림/);
}
