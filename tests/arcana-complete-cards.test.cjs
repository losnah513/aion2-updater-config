const assert = require('node:assert/strict');
global.window=global;
global.localStorage={getItem:()=>null};
for(const name of ['state','api','skillTargetRules','skillSelector','classService','classSelector','pveSample','gearPlan','cardEditor']){
  require('../arcana/js/'+name+'.js');
}
const a=ArcanaApp, s=a.state, p=a.gearPlan;
Object.assign(s,a.api.getFallbackData());
s.currentClassKey='cleric';
a.classSelector.applyClassSkillData('cleric');
s.ownedCards={양피지:['고통의 연쇄','약화의 낙인','단죄','대지의 응보'].map((skill,i)=>({skill,level:[2,1,2,1][i]}))};
s.equipmentOptions={ring1:[],ring2:[]};
s.selectedTargetSkills=['벽력','쾌유의 광휘'];
s.targetSkillLevels={'벽력':20,'쾌유의 광휘':20};
s.passiveTargets=[];
function validate(route){
  const m=route.meta;
  assert.equal(m.cardRows.length,24);
  assert.equal(m.edits.length,m.changes.total);
  for(const part of s.arcanaTypes){
    const slots=route.cards[part];
    assert.equal(m.cardRows.filter(r=>r.part===part).length,4);
    assert.ok(slots.length<=4 && new Set(slots.map(x=>x.skill)).size===slots.length);
    assert.ok(slots.every(x=>s.skillsByArcana[part].includes(x.skill)&&x.level>=1&&x.level<=4));
    assert.ok(slots.reduce((n,x)=>n+x.level-1,0)<=5);
  }
  for(const row of m.rows){
    const total=Object.values(route.cards).flat().reduce((n,x)=>n+(x.skill===row.skill?x.level:0),0);
    assert.equal(total,row.cardTotal);
    assert.equal(row.current+row.bonus+row.equipment+total,row.finalLevel);
  }
}
const display = (passive=false)=>a.skillSelector.displayRanked(passive?s.passiveSkills:s.activeSkills,passive).map(r=>r.skill);
assert.deepEqual(display().slice(4,8),['심판의 번개','재생의 빛','단죄','치유의 빛']);
assert.deepEqual(display(true).slice(0,2),['찬란한 가호','대지의 은총']);
const original=structuredClone(s.ownedCards);
const plan=p.generate();
plan.routes.forEach(validate);
assert.deepEqual(s.ownedCards,original);
const scroll=plan.meta.cardRows.filter(r=>r.part==='양피지');
assert.deepEqual(scroll.map(r=>r.status),['변경','변경','유지','유지']);
assert.deepEqual(scroll.map(r=>r.skill).sort(),['단죄','대지의 응보','쾌유의 광휘','벽력'].sort());
assert.ok(plan.meta.rows.every(r=>r.finalLevel===20));
assert.ok(plan.meta.cardRows.some(r=>r.extra && r.reason));
s.recommendationMeta=plan.meta;
assert.equal(a.cardEditor.getGuideText().match(/[1-4]번 · /g).length,24);
assert.equal(p.cardRows(['거울'],{거울:[{}, {skill:'찬란한 가호',level:1}]},
  {거울:[{skill:'찬란한 가호',level:1}]})[1].status,'유지');
s.ownedCards={};
for(const {key} of a.classService.list){
  s.currentClassKey=key;
  a.classSelector.applyClassSkillData(key);
  for(const passive of [true,false]){
    const list=display(passive);
    assert.equal(new Set(list).size,passive?s.passiveSkills.length:s.activeSkills.length);
    const scores=list.map(skill=>{
      const {sample,counts}=a.skillSelector.adoption(skill,passive);
      if(!counts)return -1;
      const [high,mid]=counts;
      return high*2>=sample.n?4*sample.n+high:mid*2>=sample.n?2*sample.n+mid:high+mid;
    });
    assert.deepEqual(scores,[...scores].sort((a,b)=>b-a),key);
  }
  const first=a.skillSelector.ranked(s.activeSkills)[0].skill;
  s.selectedTargetSkills=[first];
  s.targetSkillLevels={[first]:20};
  s.passiveTargets=a.skillSelector.ranked(s.passiveSkills,true).slice(0,2).map(r=>r.skill);
  p.generate().routes.forEach(validate);
}
console.log('PASS four-slot guides, cleric priorities and nine-class growth limits');
